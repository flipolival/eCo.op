-- ============================================================
-- MIGRAÇÃO: migration_proteger_mensalidades.sql
-- ------------------------------------------------------------
-- CORRIGE UMA FALHA: "mensalidade grátis para sempre".
--
-- A política "Utilizador cria a sua própria mensalidade" só exigia
-- auth.uid() = user_id, e perfil/editar/page.tsx fazia o upsert no
-- browser. Qualquer pessoa com sessão podia inserir a sua linha com
--   estado = 'ativa'  ou  data_fim_teste = '2099-01-01'
-- e mensalidade_ok() deixava-a passar. Pior: mensalidade_ok() também
-- devolvia true quando NÃO havia linha, por isso bastava mudar o tipo
-- para produtor/negócio e simplesmente não criar linha nenhuma.
--
-- Solução:
--   1. O browser deixa de poder escrever em "mensalidades" (sem
--      política de INSERT e sem privilégios de escrita). Só leitura
--      da própria linha, como antes.
--   2. A linha passa a ser criada no servidor, por um trigger em
--      "perfis" (SECURITY DEFINER), sempre com os valores por defeito
--      da tabela (estado 'teste', 60 dias, sem ids do Stripe).
--   3. Quem já é produtor/negócio e não tem linha recebe uma agora.
--   4. mensalidade_ok() passa a recusar quem é produtor/negócio e
--      não tem linha (falha fechada).
--
-- Não afeta: o service role (webhook do Stripe, rotas /api/mensalidade),
-- nem funções SECURITY DEFINER (handle_new_user).
-- Idempotente: pode ser corrida mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- 1. O browser deixa de escrever em mensalidades.
drop policy if exists "Utilizador cria a sua própria mensalidade" on mensalidades;
revoke insert, update, delete on public.mensalidades from anon, authenticated;

-- 2. A linha é criada no servidor quando o perfil passa a produtor/negócio
--    (no registo ou ao trocar de tipo). Se já existir, não faz nada, para
--    nunca reiniciar o período de teste.
create or replace function public.criar_mensalidade_ao_mudar_tipo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.tipo in ('produtor', 'negocio') then
    insert into public.mensalidades (user_id, tipo)
    values (new.user_id, new.tipo)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_criar_mensalidade_perfis on public.perfis;
create trigger trg_criar_mensalidade_perfis
  after insert or update of tipo on public.perfis
  for each row execute function public.criar_mensalidade_ao_mudar_tipo();

-- 3. Contas existentes que são produtor/negócio mas ficaram sem linha
--    (ficavam isentas para sempre) recebem agora o teste de 60 dias.
insert into public.mensalidades (user_id, tipo)
select p.user_id, p.tipo
from public.perfis p
where p.tipo in ('produtor', 'negocio')
on conflict (user_id) do nothing;

-- 4. Igual à versão de migration_cooperativa_produtores_cobertos.sql,
--    exceto que "sem linha de mensalidade" deixa de passar.
create or replace function public.mensalidade_ok(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_tipo text;
  v_cooperativa_id uuid;
  v_cooperativa_confirmada boolean;
  v_cooperativa_coberto boolean;
  v_coop_estado text;
  v_coop_fim_teste timestamptz;
  v_estado text;
  v_fim_teste timestamptz;
begin
  select tipo, cooperativa_id, cooperativa_confirmada, cooperativa_coberto
    into v_tipo, v_cooperativa_id, v_cooperativa_confirmada, v_cooperativa_coberto
  from perfis where user_id = p_user_id;

  if v_tipo is null or v_tipo = 'consumidor' then
    return true;
  end if;

  if v_cooperativa_confirmada and v_cooperativa_coberto and v_cooperativa_id is not null and v_tipo = 'produtor' then
    select estado, data_fim_teste into v_coop_estado, v_coop_fim_teste
    from cooperativas where id = v_cooperativa_id;

    return v_coop_estado = 'ativa' or (v_coop_estado = 'teste' and v_coop_fim_teste > now());
  end if;

  select estado, data_fim_teste into v_estado, v_fim_teste
  from mensalidades where user_id = p_user_id;

  if v_estado is null then
    return false; -- produtor/negócio sem linha: o trigger garante que existe, por isso não deve acontecer
  end if;

  return v_estado = 'ativa' or (v_estado = 'teste' and v_fim_teste > now());
end;
$$;

-- ------------------------------------------------------------
-- VERIFICAÇÃO (correr à parte, no SQL Editor, depois de aplicar):
--
--   select polname from pg_policy where polrelid = 'public.mensalidades'::regclass;
--   -- só deve aparecer "Utilizador vê a sua própria mensalidade"
--
-- Teste manual: com a sessão de um utilizador normal no browser,
--   await supabase.from('mensalidades').insert({ user_id: '<id>', tipo: 'produtor', estado: 'ativa' })
-- tem de falhar (permission denied).
--
-- AUDITORIA (linhas que possam já ter sido forjadas antes desta correção):
--
--   select user_id, tipo, estado, data_fim_teste, criado_em
--   from public.mensalidades
--   where (estado = 'ativa' and stripe_subscription_id is null)
--      or data_fim_teste > criado_em + interval '61 days';
-- ------------------------------------------------------------
