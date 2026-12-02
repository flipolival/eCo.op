-- ============================================================
-- Carteiras de boletos: cada pessoa só lê a sua.
--
-- Problema: a política "Carteiras são visíveis para gerir trocas"
-- tinha "for select using (true)" e nunca foi substituída. A chave
-- anónima vai em cada browser, por isso bastava uma consulta a
-- /rest/v1/boletos_carteiras para listar user_id e saldo de todos.
--
-- Correção: remove TODAS as políticas de leitura da tabela (seja qual
-- for o nome em produção) e cria uma só, limitada à própria linha.
--
-- Nada no código lê saldos de outras pessoas: o saldo próprio vem de
-- obter_saldo_atual() (security definer), as transferências correm em
-- transferir_boletos() (security definer) e o cron usa a chave de
-- serviço (ignora a RLS). Por isso não é preciso expor mais nada.
-- Se um fluxo futuro precisar de uma informação derivada de outra
-- pessoa (ex.: "tem saldo suficiente?"), faz-se uma função security
-- definer que devolva só essa resposta, nunca o saldo.
--
-- Executar no editor SQL do Supabase.
-- ============================================================

do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'boletos_carteiras'
      and cmd in ('SELECT', 'ALL')
  loop
    execute format('drop policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

alter table boletos_carteiras enable row level security;

create policy "Carteira visível só ao próprio"
  on boletos_carteiras for select
  to authenticated
  using (auth.uid() = user_id);

-- Sem sessão não há nada para ler.
revoke select on boletos_carteiras from anon;
