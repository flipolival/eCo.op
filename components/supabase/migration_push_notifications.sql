-- ============================================================
-- Guarda as subscrições de notificações push (Web Push API) de
-- cada utilizador, uma por dispositivo/browser onde ativou as
-- notificações. Necessário para poder enviar notificações push
-- reais para o telemóvel (incluindo dentro da app instalada via
-- TWA/Bubblewrap, que usa o motor do Chrome).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  endpoint text not null unique,
  chave_p256dh text not null,
  chave_auth text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_push_subscriptions_user on push_subscriptions(user_id);

alter table push_subscriptions enable row level security;

drop policy if exists "Utilizador vê as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador vê as suas próprias subscrições push"
  on push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador cria as suas próprias subscrições push"
  on push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador remove as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador remove as suas próprias subscrições push"
  on push_subscriptions for delete
  using (auth.uid() = user_id);

-- Ativar/desativar notificações push, por dispositivo.
alter table preferencias_notificacoes add column if not exists push_ativado boolean not null default false;
