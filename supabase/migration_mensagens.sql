-- ============================================================
-- Cria a funcionalidade de mensagens diretas entre utilizadores.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists mensagens (
  id uuid primary key default uuid_generate_v4(),
  remetente_id uuid references auth.users(id) on delete cascade not null,
  destinatario_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  lida boolean default false,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_remetente on mensagens(remetente_id);
create index if not exists idx_mensagens_destinatario on mensagens(destinatario_id);

alter table mensagens enable row level security;

drop policy if exists "Utilizador vê as mensagens que enviou ou recebeu" on mensagens;
create policy "Utilizador vê as mensagens que enviou ou recebeu"
  on mensagens for select
  using (auth.uid() = remetente_id or auth.uid() = destinatario_id);

drop policy if exists "Utilizador autenticado envia mensagens" on mensagens;
create policy "Utilizador autenticado envia mensagens"
  on mensagens for insert
  with check (auth.uid() = remetente_id);

drop policy if exists "Destinatário marca mensagens como lidas" on mensagens;
create policy "Destinatário marca mensagens como lidas"
  on mensagens for update
  using (auth.uid() = destinatario_id);

-- Nova categoria de notificação para mensagens diretas (separada do
-- fórum, que já tinha a sua própria categoria). Cria a tabela de
-- preferências primeiro, caso a migração correspondente ainda não
-- tenha sido corrida (torna esta migração independente da ordem).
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

alter table preferencias_notificacoes add column if not exists mensagens boolean not null default true;
