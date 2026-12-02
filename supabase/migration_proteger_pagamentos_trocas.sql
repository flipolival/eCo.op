-- ============================================================
-- MIGRAÇÃO: migration_proteger_pagamentos_trocas.sql
-- ------------------------------------------------------------
-- CORRIGE: em "biblioteca_emprestimos", "boletos_trocas" e
-- "trocas_circulares" a política de UPDATE era só
-- "using (participante)": sem WITH CHECK, sem restrição de colunas e
-- sem controlo de transições. O pagamento em boletos era feito à
-- parte, no browser, com transferirBoletos(). Resultado, a partir do
-- browser:
--   * quem pede podia pôr estado = 'emprestado' / 'concluida' sem pagar;
--   * podia mudar taxa_desgaste / horas / quantidade / metodo_pagamento;
--   * podia chamar transferir_boletos com um valor qualquer (a função
--     não liga o valor à troca) e depois concluir a troca;
--   * se a página falhasse entre o pagamento e a mudança de estado, o
--     clique seguinte cobrava duas vezes.
-- (O INSERT tinha o mesmo problema: dava para criar o pedido já em
-- 'emprestado'/'concluida', ou com o custo e o prestador à escolha.)
--
-- Solução, em quatro camadas:
--   1. O custo passa a ser decidido no servidor, ao criar o pedido
--      (trigger BEFORE INSERT) e fica congelado:
--        biblioteca_emprestimos.taxa_desgaste (já existia)
--        boletos_trocas.custo, trocas_circulares.custo (colunas novas)
--      O trigger também força estado = 'pendente', o outro participante
--      (dono / prestador / publicador) e valida horas e método de pagamento.
--   2. Privilégios por coluna: o browser só pode escrever "estado" e
--      "atualizado_em" em UPDATE, e só as colunas que a app usa em INSERT.
--   3. Políticas de UPDATE com WITH CHECK + trigger que só aceita as
--      transições de estado que a app usa. A transição que implica
--      pagamento NÃO está na lista do browser:
--        emprestimos:  aguarda_confirmacao -> emprestado
--        trocas:       aguarda_confirmacao -> concluida
--      Só se faz pelas funções confirmar_emprestimo(),
--      confirmar_troca_boletos() e confirmar_troca_circular().
--   4. Essas funções fazem, numa única transação e com a linha
--      bloqueada: validar quem chama e o estado -> cobrar o custo
--      guardado na linha -> mudar o estado. Não há pagamento sem
--      estado, nem estado sem pagamento, nem cobrança dupla (se já
--      houver débito para esta troca, só se cobra o que falta).
--
-- Não afeta o service role (rotas /api), funções SECURITY DEFINER nem
-- o SQL Editor (current_user <> authenticated/anon).
-- Idempotente: pode ser corrida mais do que uma vez.
-- Executar no editor SQL do Supabase, e publicar o código novo logo a
-- seguir (ver nota no fim sobre separadores abertos com código antigo).
-- ============================================================


-- ------------------------------------------------------------
-- 0. Custo congelado nas trocas
-- ------------------------------------------------------------
-- O preenchimento dos pedidos já existentes só corre quando a coluna é
-- criada agora: numa repetição da migração não pode recalcular o custo
-- com o preço atual, senão desfazia o congelamento.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'boletos_trocas' and column_name = 'custo'
  ) then
    alter table public.boletos_trocas add column custo numeric(10,4) not null default 0;

    -- O custo que a app calculava ao confirmar (preço atual x horas).
    -- Boleias contam sempre uma unidade.
    update public.boletos_trocas t
       set custo = round(
             case when s.categoria = 'boleias' then 1 else t.horas end
             * coalesce(s.boletos_por_hora, 0), 4)
      from public.boletos_servicos s
     where s.id = t.servico_id;
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'trocas_circulares' and column_name = 'custo'
  ) then
    alter table public.trocas_circulares add column custo numeric(10,4) not null default 0;

    update public.trocas_circulares tc
       set custo = case
             when tc.metodo_pagamento = 'boletos' and not m.eh_doacao
               then round(coalesce(m.preco, 0) * coalesce(tc.quantidade, 1), 4)
             else 0
           end
      from public.materiais_circulares m
     where m.id = tc.material_id;
  end if;
end $$;


-- ------------------------------------------------------------
-- 1. Transferência: núcleo interno + função pública
-- ------------------------------------------------------------
-- O corpo é o de transferir_boletos() em
-- migration_boletos_transferencia_segura.sql, mas a origem é um
-- parâmetro. Não é chamável pelo browser: só pelas funções abaixo.
-- Mantém o saldo mínimo (-10) em sincronia com lib/boletos.ts e
-- saldo_minimo_check.

create or replace function public._transferir_boletos_interno(
  p_de uuid,
  p_para uuid,
  p_valor numeric,
  p_troca_id uuid,
  p_descricao text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_saldo_minimo constant numeric := -10;
  v_saldo_origem numeric;
  v_saldo_destino numeric;
  v_novo_saldo_origem numeric;
begin
  if p_de is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  if p_para is null or p_valor is null then
    raise exception 'Transferência inválida.' using errcode = '22023';
  end if;

  if p_para = p_de then
    raise exception 'Não é possível transferir boletos para a própria conta.' using errcode = '22023';
  end if;

  if p_valor <= 0 or p_valor = 'NaN'::numeric or p_valor <> round(p_valor, 4) then
    raise exception 'O valor da transferência tem de ser positivo.' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_para) then
    raise exception 'O destinatário não existe.' using errcode = '22023';
  end if;

  insert into boletos_carteiras (user_id) values (p_de), (p_para)
  on conflict (user_id) do nothing;

  perform 1
     from boletos_carteiras
    where user_id in (p_de, p_para)
    order by user_id
      for update;

  v_saldo_origem := public._boletos_depreciar_carteira(p_de);
  v_saldo_destino := public._boletos_depreciar_carteira(p_para);

  v_novo_saldo_origem := v_saldo_origem - p_valor;

  if v_novo_saldo_origem < c_saldo_minimo then
    raise exception 'Esta transação deixaria o saldo em % boletos, abaixo do limite mínimo de %.',
      to_char(v_novo_saldo_origem, 'FM999999990.00'), c_saldo_minimo
      using errcode = 'check_violation';
  end if;

  update boletos_carteiras
     set saldo = saldo - p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = p_de;

  update boletos_carteiras
     set saldo = saldo + p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = p_para;

  insert into boletos_transacoes (user_id, troca_id, tipo, valor, descricao, saldo_antes)
  values
    (p_de,   p_troca_id, 'debito',  -p_valor, p_descricao, v_saldo_origem),
    (p_para, p_troca_id, 'credito',  p_valor, p_descricao, v_saldo_destino);
end;
$$;

revoke all on function public._transferir_boletos_interno(uuid, uuid, numeric, uuid, text) from public, anon, authenticated;

-- Pública (continua a ser usada, por exemplo, pelas encomendas do Mercado):
-- a origem é sempre quem chama.
create or replace function public.transferir_boletos(
  p_para uuid,
  p_valor numeric,
  p_troca_id uuid,
  p_descricao text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  perform public._transferir_boletos_interno(auth.uid(), p_para, p_valor, p_troca_id, p_descricao);
end;
$$;

revoke all on function public.transferir_boletos(uuid, numeric, uuid, text) from public, anon;
grant execute on function public.transferir_boletos(uuid, numeric, uuid, text) to authenticated;

-- O que ainda falta cobrar a quem paga uma troca: o custo menos o que
-- já foi debitado com este troca_id. Dá idempotência (um segundo
-- clique, ou um pagamento feito por código antigo que falhou antes de
-- mudar o estado, não cobra outra vez) e impede que um pré-pagamento
-- de um valor qualquer reduza o que é devido.
create or replace function public._boletos_por_pagar(p_pagador uuid, p_troca_id uuid, p_custo numeric)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select greatest(
    round(p_custo, 4) - coalesce((
      select sum(-t.valor)
        from boletos_transacoes t
       where t.user_id = p_pagador
         and t.troca_id = p_troca_id
         and t.tipo = 'debito'
    ), 0),
    0
  )
$$;

revoke all on function public._boletos_por_pagar(uuid, uuid, numeric) from public, anon, authenticated;


-- ------------------------------------------------------------
-- 2. Cálculo do custo de um empréstimo (igual a calcularCustoEmprestimo
--    em lib/boletos.ts)
-- ------------------------------------------------------------
create or replace function public._custo_emprestimo(
  p_taxa numeric,
  p_tipo text,
  p_inicio date,
  p_fim date
)
returns numeric
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when coalesce(p_taxa, 0) <= 0 then 0
    when p_tipo is null or p_tipo = 'total' or p_inicio is null or p_fim is null then p_taxa
    else p_taxa * greatest(1, case p_tipo
      when 'semana' then ceil(greatest(1, p_fim - p_inicio) / 7.0)
      when 'mes'    then ceil(greatest(1, p_fim - p_inicio) / 30.0)
      else greatest(1, p_fim - p_inicio)
    end)
  end
$$;


-- ============================================================
-- 3. biblioteca_emprestimos
-- ============================================================

-- 3.1 Privilégios por coluna
revoke insert, update on public.biblioteca_emprestimos from anon, authenticated;
grant update (estado, atualizado_em) on public.biblioteca_emprestimos to authenticated;
-- taxa_desgaste continua aceite no INSERT só para não partir separadores
-- abertos com código antigo; o trigger substitui sempre o valor.
grant insert (item_id, dono_id, requisitante_id, data_inicio, data_prevista_devolucao, mensagem, taxa_desgaste)
  on public.biblioteca_emprestimos to authenticated;

-- 3.2 Política de UPDATE com WITH CHECK
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'biblioteca_emprestimos' and cmd in ('UPDATE', 'ALL')
  loop
    execute format('drop policy %I on public.biblioteca_emprestimos', pol.policyname);
  end loop;
end $$;

create policy "Participantes atualizam o estado do empréstimo"
  on public.biblioteca_emprestimos for update
  to authenticated
  using (auth.uid() = dono_id or auth.uid() = requisitante_id)
  with check (auth.uid() = dono_id or auth.uid() = requisitante_id);

-- 3.3 INSERT: o servidor decide dono, estado e custo
create or replace function public.preparar_emprestimo()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_item public.biblioteca_itens%rowtype;
  v_custo numeric;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  select * into v_item from public.biblioteca_itens where id = new.item_id;
  if not found then
    raise exception 'O item não existe.' using errcode = '22023';
  end if;

  if v_item.user_id = new.requisitante_id then
    raise exception 'Não podes pedir emprestado um item teu.' using errcode = '22023';
  end if;

  v_custo := public._custo_emprestimo(v_item.taxa_desgaste, v_item.tipo_taxa, new.data_inicio, new.data_prevista_devolucao);
  if v_custo > 999999 then
    raise exception 'O custo deste pedido é demasiado elevado.' using errcode = '22023';
  end if;

  new.dono_id := v_item.user_id;
  new.estado := 'pendente';
  new.taxa_desgaste := round(v_custo, 2);
  new.criado_em := now();
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists preparar_emprestimo on public.biblioteca_emprestimos;
create trigger preparar_emprestimo
  before insert on public.biblioteca_emprestimos
  for each row execute function public.preparar_emprestimo();

-- 3.4 UPDATE: só as transições que a app usa
--   dono:       pendente -> aceite | cancelada
--               aceite -> aguarda_confirmacao
--               emprestado -> devolvido
--   requisitante: pendente | aceite | aguarda_confirmacao -> cancelada
--   aguarda_confirmacao -> emprestado: só confirmar_emprestimo()
create or replace function public.proteger_emprestimos()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_eh_dono boolean;
  v_eh_requisitante boolean;
  v_de text;
  v_para text;
  v_permitido boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  -- Rede de segurança caso os privilégios por coluna sejam repostos.
  if new.id is distinct from old.id
     or new.item_id is distinct from old.item_id
     or new.dono_id is distinct from old.dono_id
     or new.requisitante_id is distinct from old.requisitante_id
     or new.data_inicio is distinct from old.data_inicio
     or new.data_prevista_devolucao is distinct from old.data_prevista_devolucao
     or new.mensagem is distinct from old.mensagem
     or new.taxa_desgaste is distinct from old.taxa_desgaste
     or new.criado_em is distinct from old.criado_em then
    raise exception 'Só o estado de um empréstimo pode ser alterado.' using errcode = '42501';
  end if;

  v_de := coalesce(old.estado, 'pendente');
  v_para := new.estado;

  if v_para is distinct from old.estado then
    v_eh_dono := auth.uid() = old.dono_id;
    v_eh_requisitante := auth.uid() = old.requisitante_id;

    v_permitido :=
      (v_eh_dono and (
        (v_de = 'pendente'   and v_para in ('aceite', 'cancelada')) or
        (v_de = 'aceite'     and v_para = 'aguarda_confirmacao') or
        (v_de = 'emprestado' and v_para = 'devolvido')
      ))
      or
      (v_eh_requisitante and
        v_de in ('pendente', 'aceite', 'aguarda_confirmacao') and v_para = 'cancelada');

    if not coalesce(v_permitido, false) then
      raise exception 'Transição de estado não permitida (% -> %).', v_de, coalesce(v_para, 'null')
        using errcode = '42501',
              hint = case when v_para = 'emprestado' then 'A confirmação da receção faz-se com confirmar_emprestimo().' else null end;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_emprestimos on public.biblioteca_emprestimos;
create trigger proteger_emprestimos
  before update on public.biblioteca_emprestimos
  for each row execute function public.proteger_emprestimos();

-- 3.5 Confirmar a receção: cobra a taxa guardada e muda o estado, tudo junto
create or replace function public.confirmar_emprestimo(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_e public.biblioteca_emprestimos%rowtype;
  v_titulo text;
  v_a_pagar numeric;
begin
  if v_uid is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  select * into v_e from public.biblioteca_emprestimos where id = p_id for update;
  if not found or v_e.requisitante_id <> v_uid then
    raise exception 'Empréstimo não encontrado.' using errcode = '42501';
  end if;

  if v_e.estado = 'emprestado' then
    return; -- já confirmado (segundo clique / repetição): nada a fazer
  end if;
  if v_e.estado is distinct from 'aguarda_confirmacao' then
    raise exception 'Este empréstimo não está a aguardar confirmação (estado: %).', coalesce(v_e.estado, 'null')
      using errcode = '22023';
  end if;

  v_a_pagar := public._boletos_por_pagar(v_uid, v_e.id, coalesce(v_e.taxa_desgaste, 0));
  if v_a_pagar > 0 then
    select titulo into v_titulo from public.biblioteca_itens where id = v_e.item_id;
    perform public._transferir_boletos_interno(
      v_uid, v_e.dono_id, v_a_pagar, v_e.id, 'Empréstimo: ' || coalesce(v_titulo, 'item')
    );
  end if;

  update public.biblioteca_emprestimos
     set estado = 'emprestado', atualizado_em = now()
   where id = v_e.id;
end;
$$;

revoke all on function public.confirmar_emprestimo(uuid) from public, anon;
grant execute on function public.confirmar_emprestimo(uuid) to authenticated;


-- ============================================================
-- 4. boletos_trocas
-- ============================================================

revoke insert, update on public.boletos_trocas from anon, authenticated;
grant update (estado, atualizado_em) on public.boletos_trocas to authenticated;
-- estado: QuadroPedidos ainda o envia; o trigger força sempre 'pendente'.
grant insert (servico_id, prestador_id, solicitante_id, horas, mensagem, estado)
  on public.boletos_trocas to authenticated;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'boletos_trocas' and cmd in ('UPDATE', 'ALL')
  loop
    execute format('drop policy %I on public.boletos_trocas', pol.policyname);
  end loop;
end $$;

create policy "Participantes atualizam o estado da troca"
  on public.boletos_trocas for update
  to authenticated
  using (auth.uid() = prestador_id or auth.uid() = solicitante_id)
  with check (auth.uid() = prestador_id or auth.uid() = solicitante_id);

-- INSERT: prestador, estado, horas e custo decididos no servidor.
-- Boleias contam sempre 1 unidade (como na app).
create or replace function public.preparar_troca_boletos()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_servico public.boletos_servicos%rowtype;
  v_horas numeric;
  v_custo numeric;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  select * into v_servico from public.boletos_servicos where id = new.servico_id;
  if not found then
    raise exception 'O serviço não existe.' using errcode = '22023';
  end if;

  if v_servico.user_id = new.solicitante_id then
    raise exception 'Não podes pedir uma troca do teu próprio serviço.' using errcode = '22023';
  end if;

  v_horas := case when v_servico.categoria = 'boleias' then 1 else new.horas end;
  if v_horas is null or v_horas = 'NaN'::numeric or v_horas <= 0 then
    raise exception 'As horas pedidas têm de ser um valor positivo.' using errcode = '22023';
  end if;

  v_custo := v_horas * coalesce(v_servico.boletos_por_hora, 0);
  if v_custo > 999999 then
    raise exception 'O custo deste pedido é demasiado elevado.' using errcode = '22023';
  end if;

  new.prestador_id := v_servico.user_id;
  new.horas := v_horas;
  new.custo := round(v_custo, 4);
  new.estado := 'pendente';
  new.criado_em := now();
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists preparar_troca_boletos on public.boletos_trocas;
create trigger preparar_troca_boletos
  before insert on public.boletos_trocas
  for each row execute function public.preparar_troca_boletos();

-- UPDATE:
--   prestador:   pendente -> aceite | cancelada;  aceite -> aguarda_confirmacao
--   solicitante: pendente | aceite | aguarda_confirmacao -> cancelada
--   aguarda_confirmacao -> concluida: só confirmar_troca_boletos()
create or replace function public.proteger_trocas_boletos()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_de text;
  v_para text;
  v_permitido boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.servico_id is distinct from old.servico_id
     or new.prestador_id is distinct from old.prestador_id
     or new.solicitante_id is distinct from old.solicitante_id
     or new.horas is distinct from old.horas
     or new.custo is distinct from old.custo
     or new.mensagem is distinct from old.mensagem
     or new.criado_em is distinct from old.criado_em then
    raise exception 'Só o estado de uma troca pode ser alterado.' using errcode = '42501';
  end if;

  v_de := coalesce(old.estado, 'pendente');
  v_para := new.estado;

  if v_para is distinct from old.estado then
    v_permitido :=
      (auth.uid() = old.prestador_id and (
        (v_de = 'pendente' and v_para in ('aceite', 'cancelada')) or
        (v_de = 'aceite'   and v_para = 'aguarda_confirmacao')
      ))
      or
      (auth.uid() = old.solicitante_id and
        v_de in ('pendente', 'aceite', 'aguarda_confirmacao') and v_para = 'cancelada');

    if not coalesce(v_permitido, false) then
      raise exception 'Transição de estado não permitida (% -> %).', v_de, coalesce(v_para, 'null')
        using errcode = '42501',
              hint = case when v_para = 'concluida' then 'A confirmação da receção faz-se com confirmar_troca_boletos().' else null end;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_trocas_boletos on public.boletos_trocas;
create trigger proteger_trocas_boletos
  before update on public.boletos_trocas
  for each row execute function public.proteger_trocas_boletos();

create or replace function public.confirmar_troca_boletos(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.boletos_trocas%rowtype;
  v_titulo text;
  v_a_pagar numeric;
begin
  if v_uid is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  select * into v_t from public.boletos_trocas where id = p_id for update;
  if not found or v_t.solicitante_id <> v_uid then
    raise exception 'Troca não encontrada.' using errcode = '42501';
  end if;

  if v_t.estado = 'concluida' then
    return;
  end if;
  if v_t.estado is distinct from 'aguarda_confirmacao' then
    raise exception 'Esta troca não está a aguardar confirmação (estado: %).', coalesce(v_t.estado, 'null')
      using errcode = '22023';
  end if;

  v_a_pagar := public._boletos_por_pagar(v_uid, v_t.id, coalesce(v_t.custo, 0));
  if v_a_pagar > 0 then
    select titulo into v_titulo from public.boletos_servicos where id = v_t.servico_id;
    perform public._transferir_boletos_interno(
      v_uid, v_t.prestador_id, v_a_pagar, v_t.id, 'Troca: ' || coalesce(v_titulo, 'serviço')
    );
  end if;

  update public.boletos_trocas
     set estado = 'concluida', atualizado_em = now()
   where id = v_t.id;
end;
$$;

revoke all on function public.confirmar_troca_boletos(uuid) from public, anon;
grant execute on function public.confirmar_troca_boletos(uuid) to authenticated;


-- ============================================================
-- 5. trocas_circulares
-- ============================================================

revoke insert, update on public.trocas_circulares from anon, authenticated;
grant update (estado, atualizado_em) on public.trocas_circulares to authenticated;
grant insert (material_id, solicitante_id, publicador_id, quantidade, metodo_pagamento, mensagem)
  on public.trocas_circulares to authenticated;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'trocas_circulares' and cmd in ('UPDATE', 'ALL')
  loop
    execute format('drop policy %I on public.trocas_circulares', pol.policyname);
  end loop;
end $$;

create policy "Participantes atualizam a sua troca circular"
  on public.trocas_circulares for update
  to authenticated
  using (auth.uid() = solicitante_id or auth.uid() = publicador_id)
  with check (auth.uid() = solicitante_id or auth.uid() = publicador_id);

-- INSERT: publicador, estado e custo decididos no servidor; o método de
-- pagamento tem de ser um dos que o material aceita (doação só se for
-- doação), senão um preço podia ser "pago" escolhendo 'doacao'.
create or replace function public.preparar_troca_circular()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_mat public.materiais_circulares%rowtype;
  v_custo numeric;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  select * into v_mat from public.materiais_circulares where id = new.material_id;
  if not found then
    raise exception 'O material não existe.' using errcode = '22023';
  end if;

  if v_mat.user_id = new.solicitante_id then
    raise exception 'Não podes pedir um material teu.' using errcode = '22023';
  end if;

  if new.quantidade is not null and (new.quantidade = 'NaN'::numeric or new.quantidade <= 0) then
    raise exception 'A quantidade pedida tem de ser um valor positivo.' using errcode = '22023';
  end if;

  if not (
       (new.metodo_pagamento = 'doacao'   and v_mat.eh_doacao)
    or (new.metodo_pagamento = 'dinheiro' and not v_mat.eh_doacao and v_mat.aceita_dinheiro)
    or (new.metodo_pagamento = 'boletos'  and not v_mat.eh_doacao and v_mat.aceita_boletos)
  ) then
    raise exception 'Este material não aceita esse método de pagamento.' using errcode = '22023';
  end if;

  v_custo := case
    when new.metodo_pagamento = 'boletos'
      then coalesce(v_mat.preco, 0) * coalesce(new.quantidade, 1)
    else 0
  end;
  if v_custo > 999999 then
    raise exception 'O custo deste pedido é demasiado elevado.' using errcode = '22023';
  end if;

  new.publicador_id := v_mat.user_id;
  new.custo := round(v_custo, 4);
  new.estado := 'pendente';
  new.criado_em := now();
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists preparar_troca_circular on public.trocas_circulares;
create trigger preparar_troca_circular
  before insert on public.trocas_circulares
  for each row execute function public.preparar_troca_circular();

-- UPDATE:
--   publicador:  pendente -> aceite | cancelada;  aceite -> aguarda_confirmacao
--   solicitante: pendente | aceite | aguarda_confirmacao -> cancelada
--   aguarda_confirmacao -> concluida: só confirmar_troca_circular()
--   (também para dinheiro/doação, onde não há boletos a mover)
create or replace function public.proteger_trocas_circulares()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_de text;
  v_para text;
  v_permitido boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.material_id is distinct from old.material_id
     or new.solicitante_id is distinct from old.solicitante_id
     or new.publicador_id is distinct from old.publicador_id
     or new.quantidade is distinct from old.quantidade
     or new.metodo_pagamento is distinct from old.metodo_pagamento
     or new.custo is distinct from old.custo
     or new.mensagem is distinct from old.mensagem
     or new.criado_em is distinct from old.criado_em then
    raise exception 'Só o estado de uma troca pode ser alterado.' using errcode = '42501';
  end if;

  v_de := coalesce(old.estado, 'pendente');
  v_para := new.estado;

  if v_para is distinct from old.estado then
    v_permitido :=
      (auth.uid() = old.publicador_id and (
        (v_de = 'pendente' and v_para in ('aceite', 'cancelada')) or
        (v_de = 'aceite'   and v_para = 'aguarda_confirmacao')
      ))
      or
      (auth.uid() = old.solicitante_id and
        v_de in ('pendente', 'aceite', 'aguarda_confirmacao') and v_para = 'cancelada');

    if not coalesce(v_permitido, false) then
      raise exception 'Transição de estado não permitida (% -> %).', v_de, coalesce(v_para, 'null')
        using errcode = '42501',
              hint = case when v_para = 'concluida' then 'A confirmação da receção faz-se com confirmar_troca_circular().' else null end;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_trocas_circulares on public.trocas_circulares;
create trigger proteger_trocas_circulares
  before update on public.trocas_circulares
  for each row execute function public.proteger_trocas_circulares();

create or replace function public.confirmar_troca_circular(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.trocas_circulares%rowtype;
  v_titulo text;
  v_a_pagar numeric;
begin
  if v_uid is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  select * into v_t from public.trocas_circulares where id = p_id for update;
  if not found or v_t.solicitante_id <> v_uid then
    raise exception 'Troca não encontrada.' using errcode = '42501';
  end if;

  if v_t.estado = 'concluida' then
    return;
  end if;
  if v_t.estado is distinct from 'aguarda_confirmacao' then
    raise exception 'Esta troca não está a aguardar confirmação (estado: %).', coalesce(v_t.estado, 'null')
      using errcode = '22023';
  end if;

  -- Só há boletos a mover quando o método é 'boletos'.
  if v_t.metodo_pagamento = 'boletos' then
    v_a_pagar := public._boletos_por_pagar(v_uid, v_t.id, coalesce(v_t.custo, 0));
    if v_a_pagar > 0 then
      select titulo into v_titulo from public.materiais_circulares where id = v_t.material_id;
      perform public._transferir_boletos_interno(
        v_uid, v_t.publicador_id, v_a_pagar, v_t.id, 'Roteiro de Materiais: ' || coalesce(v_titulo, 'material')
      );
    end if;
  end if;

  update public.trocas_circulares
     set estado = 'concluida', atualizado_em = now()
   where id = v_t.id;
end;
$$;

revoke all on function public.confirmar_troca_circular(uuid) from public, anon;
grant execute on function public.confirmar_troca_circular(uuid) to authenticated;


notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- NOTA DE PUBLICAÇÃO
-- ------------------------------------------------------------
-- Um separador aberto com o código ANTIGO que tente confirmar depois
-- desta migração: o pagamento (transferirBoletos) ainda passa, mas a
-- mudança de estado é recusada pelo trigger. Ninguém é cobrado duas
-- vezes por isso: ao recarregar a página (código novo), confirmar_*()
-- vê o débito já feito para essa troca e só muda o estado.

-- ------------------------------------------------------------
-- VERIFICAÇÃO (SQL Editor)
-- ------------------------------------------------------------
-- Privilégios de UPDATE do browser (deve listar só estado e atualizado_em):
--   select table_name, grantee, column_name
--   from information_schema.column_privileges
--   where table_schema = 'public'
--     and table_name in ('biblioteca_emprestimos', 'boletos_trocas', 'trocas_circulares')
--     and privilege_type = 'UPDATE' and grantee in ('anon', 'authenticated')
--   order by 1, 3;
--
-- Políticas:
--   select tablename, policyname, cmd, qual, with_check from pg_policies
--   where schemaname = 'public'
--     and tablename in ('biblioteca_emprestimos', 'boletos_trocas', 'trocas_circulares');
--
-- Testes manuais, com a sessão de quem pede, no browser (têm de falhar):
--   await supabase.from('boletos_trocas').update({ estado: 'concluida' }).eq('id', '<id>')
--   await supabase.from('biblioteca_emprestimos').update({ estado: 'emprestado' }).eq('id', '<id>')
--   await supabase.from('trocas_circulares').update({ estado: 'concluida' }).eq('id', '<id>')
--   await supabase.from('boletos_trocas').update({ horas: 0.01 }).eq('id', '<id>')
--   await supabase.from('biblioteca_emprestimos').update({ taxa_desgaste: 0 }).eq('id', '<id>')
--   await supabase.from('biblioteca_emprestimos').insert({ item_id: '<id>', dono_id: '<eu>', requisitante_id: '<eu>' })
--      -- (aceita, mas o trigger põe o dono certo, estado 'pendente' e a taxa do item)
--   await supabase.rpc('confirmar_troca_boletos', { p_id: '<id em aguarda_confirmacao>' })
--      -- como solicitante: tem de funcionar uma vez; repetir não cobra de novo.
--
-- AUDITORIA (registos possivelmente já adulterados). Cada query lista
-- linhas já "entregues" em que o que foi debitado a quem pede é MENOR
-- que o custo (pagou de menos ou nada) ou MAIOR (cobrança dupla):
--
--   -- Empréstimos
--   select e.id, e.estado, e.taxa_desgaste,
--          coalesce(p.pago, 0) as pago, e.requisitante_id, e.dono_id
--   from public.biblioteca_emprestimos e
--   left join lateral (
--     select sum(-t.valor) as pago from public.boletos_transacoes t
--     where t.troca_id = e.id and t.user_id = e.requisitante_id and t.tipo = 'debito'
--   ) p on true
--   where e.estado in ('emprestado', 'devolvido') and e.taxa_desgaste > 0
--     and coalesce(p.pago, 0) <> e.taxa_desgaste;
--
--   -- Banco de Serviços (o custo é o atual; pode diferir se o preço mudou)
--   select t.id, t.estado, t.custo, coalesce(p.pago, 0) as pago,
--          t.solicitante_id, t.prestador_id
--   from public.boletos_trocas t
--   left join lateral (
--     select sum(-x.valor) as pago from public.boletos_transacoes x
--     where x.troca_id = t.id and x.user_id = t.solicitante_id and x.tipo = 'debito'
--   ) p on true
--   where t.estado = 'concluida' and t.custo > 0
--     and coalesce(p.pago, 0) <> t.custo;
--
--   -- Roteiro de Materiais (só método boletos)
--   select c.id, c.estado, c.custo, coalesce(p.pago, 0) as pago,
--          c.solicitante_id, c.publicador_id
--   from public.trocas_circulares c
--   left join lateral (
--     select sum(-x.valor) as pago from public.boletos_transacoes x
--     where x.troca_id = c.id and x.user_id = c.solicitante_id and x.tipo = 'debito'
--   ) p on true
--   where c.estado = 'concluida' and c.metodo_pagamento = 'boletos' and c.custo > 0
--     and coalesce(p.pago, 0) <> c.custo;
-- ------------------------------------------------------------
