-- ============================================================
-- Cria a tabela de preferências de notificações: permite a cada
-- utilizador escolher que tipos de notificação quer receber
-- (pedidos, encomendas/trocas, fórum, comentários) e se quer
-- também recebê-las por email.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_notificacoes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pedidos boolean not null default true,
  encomendas_trocas boolean not null default true,
  forum boolean not null default true,
  comentarios boolean not null default true,
  email_ativado boolean not null default false,
  atualizado_em timestamptz default now()
);

alter table preferencias_notificacoes enable row level security;

drop policy if exists "Utilizador vê as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador vê as suas próprias preferências de notificação"
  on preferencias_notificacoes for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador cria as suas próprias preferências de notificação"
  on preferencias_notificacoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador atualiza as suas próprias preferências de notificação"
  on preferencias_notificacoes for update
  using (auth.uid() = user_id);
