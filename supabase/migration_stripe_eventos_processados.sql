-- Idempotência do webhook do Stripe: guarda os ids dos eventos já processados.
create table if not exists stripe_eventos_processados (
  id text primary key,
  recebido_em timestamptz not null default now()
);

-- Só o servidor (service role, que ignora RLS) lê/escreve esta tabela.
alter table stripe_eventos_processados enable row level security;
