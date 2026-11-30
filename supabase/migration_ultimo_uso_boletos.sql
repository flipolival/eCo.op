-- Usada pelo cron de desvalorização (app/api/cron/verificar-desvalorizacao-boletos):
-- devolve, numa só consulta, a data do último uso (crédito ou débito) de cada utilizador.

create index if not exists idx_boletos_transacoes_uso
  on boletos_transacoes (user_id, criado_em desc)
  where tipo in ('credito', 'debito');

create or replace function ultimo_uso_boletos(ids uuid[])
returns table (user_id uuid, ultimo_uso timestamptz)
language sql
stable
as $$
  select t.user_id, max(t.criado_em) as ultimo_uso
  from boletos_transacoes t
  where t.user_id = any(ids)
    and t.tipo in ('credito', 'debito')
  group by t.user_id
$$;

-- Só o servidor (service role) a pode chamar.
revoke execute on function ultimo_uso_boletos(uuid[]) from public, anon, authenticated;
grant execute on function ultimo_uso_boletos(uuid[]) to service_role;
