-- ============================================================
-- Segurança das carteiras de boletos.
--
-- Problema: boletos_carteiras tinha "for update using (true)" e
-- "for insert with check (true)", e boletos_transacoes tinha
-- "for insert with check (true)", sem "to authenticated". Quem
-- tivesse a chave anon pública (que vai no bundle do browser)
-- podia alterar qualquer saldo, sem limite máximo. Além disso,
-- a transferência corria no browser em vários passos sem
-- transação (condições de corrida, saldos a meio).
--
-- Correção:
--   1. transferir_boletos(): transferência atómica no Postgres,
--      com auth.uid() como origem (nunca vem do cliente).
--   2. obter_saldo_atual(): aplica a depreciação diária e cria a
--      carteira própria, também no servidor.
--   3. Remove TODAS as políticas de insert/update/delete das duas
--      tabelas e retira esses privilégios a anon/authenticated.
--      O cliente só continua a poder LER (select).
--
-- A taxa de depreciação (1%/dia) e o saldo mínimo (-10) estão
-- repetidos aqui; manter em sincronia com lib/boletos.ts e com
-- a constraint saldo_minimo_check.
--
-- Executar no editor SQL do Supabase.
-- ============================================================


-- ------------------------------------------------------------
-- 1. Fechar a escrita direta
-- ------------------------------------------------------------

-- Remove qualquer política que não seja de leitura, seja qual for
-- o nome que tenha na base de dados em produção.
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('boletos_carteiras', 'boletos_transacoes')
      and cmd <> 'SELECT'
  loop
    execute format('drop policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

alter table boletos_carteiras enable row level security;
alter table boletos_transacoes enable row level security;

revoke insert, update, delete, truncate on boletos_carteiras from anon, authenticated;
revoke insert, update, delete, truncate on boletos_transacoes from anon, authenticated;


-- ------------------------------------------------------------
-- 2. Depreciação (uso interno — não exposta ao cliente)
-- ------------------------------------------------------------
-- Aplica a depreciação de 1%/dia (dias completos) a uma carteira,
-- criando-a se não existir, e devolve o saldo já depreciado.
-- Faz lock da linha, por isso deve ser chamada dentro de uma
-- transação (as funções públicas abaixo já o são).

create or replace function public._boletos_depreciar_carteira(p_user_id uuid)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_taxa constant numeric := 0.01;
  v_saldo numeric;
  v_atualizado_em timestamptz;
  v_dias integer;
  v_novo_saldo numeric;
  v_perdido numeric;
begin
  insert into boletos_carteiras (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  select saldo, atualizado_em
    into v_saldo, v_atualizado_em
    from boletos_carteiras
   where user_id = p_user_id
   for update;

  v_dias := floor(extract(epoch from (now() - v_atualizado_em)) / 86400)::integer;

  -- Só atualiza quando já passou pelo menos 1 dia completo.
  if v_dias < 1 then
    return v_saldo;
  end if;

  v_novo_saldo := v_saldo * power(1 - c_taxa, v_dias);
  v_perdido := v_saldo - v_novo_saldo;

  update boletos_carteiras
     set saldo = v_novo_saldo,
         atualizado_em = v_atualizado_em + make_interval(days => v_dias)
   where user_id = p_user_id;

  if v_perdido > 0.0001 then
    insert into boletos_transacoes (user_id, tipo, valor, descricao, saldo_antes)
    values (p_user_id, 'depreciacao', -v_perdido, 'Deterioração de ' || v_dias || ' dia(s)', v_saldo);
  end if;

  -- Devolve o valor tal como ficou guardado (numeric(10,4)).
  select saldo into v_novo_saldo from boletos_carteiras where user_id = p_user_id;
  return v_novo_saldo;
end;
$$;

revoke all on function public._boletos_depreciar_carteira(uuid) from public, anon, authenticated;


-- ------------------------------------------------------------
-- 3. Saldo atual da própria pessoa
-- ------------------------------------------------------------

create or replace function public.obter_saldo_atual()
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  return public._boletos_depreciar_carteira(auth.uid());
end;
$$;

revoke all on function public.obter_saldo_atual() from public, anon;
grant execute on function public.obter_saldo_atual() to authenticated;


-- ------------------------------------------------------------
-- 4. Transferência atómica
-- ------------------------------------------------------------
-- A origem é sempre auth.uid(): só se consegue pagar com o próprio
-- saldo. Tudo corre numa única transação; as duas carteiras ficam
-- bloqueadas (sempre pela mesma ordem, para evitar deadlocks), por
-- isso dois pagamentos simultâneos são executados um depois do outro
-- e o saldo mínimo é verificado sobre o saldo real.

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
declare
  c_saldo_minimo constant numeric := -10;
  v_de uuid := auth.uid();
  v_saldo_origem numeric;
  v_saldo_destino numeric;
  v_novo_saldo_origem numeric;
begin
  if v_de is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  if p_para is null or p_valor is null then
    raise exception 'Transferência inválida.' using errcode = '22023';
  end if;

  if p_para = v_de then
    raise exception 'Não é possível transferir boletos para a própria conta.' using errcode = '22023';
  end if;

  -- Também rejeita NaN/infinito e valores com mais casas do que a coluna guarda.
  if p_valor <= 0 or p_valor = 'NaN'::numeric or p_valor <> round(p_valor, 4) then
    raise exception 'O valor da transferência tem de ser positivo.' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_para) then
    raise exception 'O destinatário não existe.' using errcode = '22023';
  end if;

  -- Garante que as duas carteiras existem e bloqueia-as pela mesma ordem.
  insert into boletos_carteiras (user_id) values (v_de), (p_para)
  on conflict (user_id) do nothing;

  perform 1
     from boletos_carteiras
    where user_id in (v_de, p_para)
    order by user_id
      for update;

  -- Depreciação primeiro, para a transferência partir de saldos atualizados.
  v_saldo_origem := public._boletos_depreciar_carteira(v_de);
  v_saldo_destino := public._boletos_depreciar_carteira(p_para);

  v_novo_saldo_origem := v_saldo_origem - p_valor;

  if v_novo_saldo_origem < c_saldo_minimo then
    raise exception 'Esta transação deixaria o saldo em % boletos, abaixo do limite mínimo de %.',
      to_char(v_novo_saldo_origem, 'FM999999990.00'), c_saldo_minimo
      using errcode = 'check_violation';
  end if;

  -- ultimo_limiar_notificado volta a 0: esta transação conta como uso,
  -- por isso o aviso de desvalorização por falta de uso recomeça.
  update boletos_carteiras
     set saldo = saldo - p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = v_de;

  update boletos_carteiras
     set saldo = saldo + p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = p_para;

  insert into boletos_transacoes (user_id, troca_id, tipo, valor, descricao, saldo_antes)
  values
    (v_de,   p_troca_id, 'debito',  -p_valor, p_descricao, v_saldo_origem),
    (p_para, p_troca_id, 'credito',  p_valor, p_descricao, v_saldo_destino);
end;
$$;

revoke all on function public.transferir_boletos(uuid, numeric, uuid, text) from public, anon;
grant execute on function public.transferir_boletos(uuid, numeric, uuid, text) to authenticated;
