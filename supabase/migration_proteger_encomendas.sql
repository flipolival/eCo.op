-- ============================================================
-- MIGRAÇÃO: migration_proteger_encomendas.sql
-- ------------------------------------------------------------
-- CORRIGE: as políticas de UPDATE em "encomendas" (comprador e produtor)
-- só tinham USING, sem WITH CHECK, e o papel "authenticated" podia escrever
-- em todas as colunas. No browser, o comprador podia fazer, por exemplo:
--   supabase.from('encomendas').update({ produtor_id: '<outro>' }).eq('id', ...)
--   supabase.from('encomendas').update({ quantidade: 0.01, metodo_pagamento: 'doacao' })
--   supabase.from('encomendas').update({ estado: 'concluida' })   -- sem pagar os boletos
-- e o produtor podia reatribuir a encomenda ou mexer em quantidade/comprador.
--
-- Solução, em três camadas:
--   1. Privilégios por coluna: o browser só pode escrever "estado" e
--      "atualizado_em" (é só isso que a app faz em updates).
--   2. Políticas de UPDATE com WITH CHECK (a linha resultante continua a ser
--      do mesmo comprador / produtor).
--   3. Trigger que só aceita as transições de estado que a app usa:
--        produtor: pendente -> confirmada | cancelada
--                  confirmada -> entregue | cancelada
--        comprador: pendente | confirmada -> cancelada
--                   entregue -> concluida
--
-- Não afeta o service role (rotas /api), funções SECURITY DEFINER nem o
-- SQL Editor (current_user <> authenticated/anon).
-- Idempotente: pode ser corrida mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Só "estado" e "atualizado_em" são atualizáveis a partir do browser
-- ------------------------------------------------------------
revoke update on public.encomendas from anon, authenticated;
grant update (estado, atualizado_em) on public.encomendas to authenticated;

-- ------------------------------------------------------------
-- 2. Políticas de UPDATE com WITH CHECK
-- ------------------------------------------------------------
-- Remove todas as políticas de UPDATE/ALL, seja qual for o nome que tenham
-- na base de dados em produção.
do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'encomendas'
      and cmd in ('UPDATE', 'ALL')
  loop
    execute format('drop policy %I on public.encomendas', pol.policyname);
  end loop;
end $$;

create policy "Produtor atualiza o estado das encomendas recebidas"
  on public.encomendas for update
  to authenticated
  using (produtor_id in (select id from public.produtores where user_id = auth.uid()))
  with check (produtor_id in (select id from public.produtores where user_id = auth.uid()));

create policy "Comprador cancela a sua encomenda"
  on public.encomendas for update
  to authenticated
  using (auth.uid() = comprador_id)
  with check (auth.uid() = comprador_id);

-- ------------------------------------------------------------
-- 3. Transições de estado válidas
-- ------------------------------------------------------------
create or replace function public.proteger_encomendas()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_eh_comprador boolean;
  v_eh_produtor boolean;
  v_de text;
  v_para text;
  v_permitido boolean;
begin
  -- Só restringe pedidos vindos diretamente do browser.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  -- Rede de segurança caso os privilégios por coluna sejam repostos.
  if new.id is distinct from old.id
     or new.produto_id is distinct from old.produto_id
     or new.produtor_id is distinct from old.produtor_id
     or new.comprador_id is distinct from old.comprador_id
     or new.quantidade is distinct from old.quantidade
     or new.mensagem is distinct from old.mensagem
     or new.metodo_pagamento is distinct from old.metodo_pagamento
     or new.criado_em is distinct from old.criado_em then
    raise exception 'Só o estado de uma encomenda pode ser alterado.' using errcode = '42501';
  end if;

  v_de := coalesce(old.estado, 'pendente');
  v_para := new.estado;

  if v_para is distinct from old.estado then
    v_eh_comprador := auth.uid() = old.comprador_id;
    v_eh_produtor := exists (
      select 1 from public.produtores p
      where p.id = old.produtor_id and p.user_id = auth.uid()
    );

    v_permitido :=
      (v_eh_produtor and (
        (v_de = 'pendente'   and v_para in ('confirmada', 'cancelada')) or
        (v_de = 'confirmada' and v_para in ('entregue', 'cancelada'))
      ))
      or
      (v_eh_comprador and (
        (v_de in ('pendente', 'confirmada') and v_para = 'cancelada') or
        (v_de = 'entregue' and v_para = 'concluida')
      ));

    if not coalesce(v_permitido, false) then
      raise exception 'Transição de estado não permitida (% -> %).', v_de, coalesce(v_para, 'null')
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_encomendas on public.encomendas;
create trigger proteger_encomendas
  before update on public.encomendas
  for each row execute function public.proteger_encomendas();

-- ------------------------------------------------------------
-- VERIFICAÇÃO (SQL Editor)
-- ------------------------------------------------------------
-- Políticas e privilégios atuais:
--   select policyname, cmd, qual, with_check from pg_policies
--   where schemaname = 'public' and tablename = 'encomendas';
--
--   select grantee, privilege_type, column_name
--   from information_schema.column_privileges
--   where table_schema = 'public' and table_name = 'encomendas'
--     and privilege_type = 'UPDATE' and grantee in ('anon', 'authenticated');
--   -- deve listar apenas estado e atualizado_em, só para authenticated.
--
-- Teste manual: com a sessão de um comprador, no browser,
--   await supabase.from('encomendas').update({ produtor_id: '<outro>' }).eq('id', '<id>')
--   await supabase.from('encomendas').update({ estado: 'concluida' }).eq('id', '<id pendente>')
-- têm de falhar (permission denied / transição não permitida).
--
-- AUDITORIA (encomendas possivelmente já adulteradas): estados inválidos,
-- ou concluídas em boletos sem a transferência correspondente:
--   select id, estado, metodo_pagamento, comprador_id, produtor_id, atualizado_em
--   from public.encomendas
--   where estado not in ('pendente', 'confirmada', 'entregue', 'concluida', 'cancelada')
--      or estado is null;
-- ------------------------------------------------------------
