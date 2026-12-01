-- ============================================================
-- Organização das conversas em /mensagens: favoritas, arquivadas,
-- "marcada como não lida" e "apagada só para mim".
--
-- Uma linha por pessoa e por conversa. A chave da conversa é
--   'direta:<id do outro utilizador>'
--   'cooperativa:<id da cooperativa>'
--   'comunidade:<id da comunidade>'
--
-- limpa_ate: instante em que a pessoa apagou a conversa para si. A lista e o
-- chat só mostram mensagens posteriores; uma mensagem nova faz a conversa
-- reaparecer. Não apaga nada à outra pessoa.
--
-- Cada pessoa só vê e altera as suas próprias linhas (RLS).
-- Idempotente. Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists public.conversas_preferencias (
  user_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  favorita boolean not null default false,
  arquivada boolean not null default false,
  nao_lida boolean not null default false,
  limpa_ate timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, chave),
  constraint conversas_preferencias_chave_check
    check (chave ~ '^(direta|cooperativa|comunidade):[0-9a-fA-F-]{36}$')
);

alter table public.conversas_preferencias enable row level security;

drop policy if exists "Utilizador vê as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador vê as suas preferências de conversas"
  on public.conversas_preferencias for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador cria as suas preferências de conversas"
  on public.conversas_preferencias for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador altera as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador altera as suas preferências de conversas"
  on public.conversas_preferencias for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador apaga as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador apaga as suas preferências de conversas"
  on public.conversas_preferencias for delete
  to authenticated
  using (auth.uid() = user_id);

revoke all on public.conversas_preferencias from anon;
