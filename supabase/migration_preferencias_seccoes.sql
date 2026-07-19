-- ============================================================
-- Permite a cada utilizador desativar, só para si, secções da app
-- que não usa (ficam escondidas do menu principal, mas continuam
-- a existir para os outros utilizadores).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_secoes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mercado boolean not null default true,
  banco_servicos boolean not null default true,
  biblioteca boolean not null default true,
  cadeia_circular boolean not null default true,
  forum boolean not null default true,
  mensagens boolean not null default true,
  notificacoes boolean not null default true,
  atualizado_em timestamptz default now()
);

-- Caso a tabela já exista de uma versão anterior, garante que estas 3
-- colunas novas (usadas para escolher os ícones do cabeçalho no
-- telemóvel) ficam lá na mesma.
alter table preferencias_secoes add column if not exists forum boolean not null default true;
alter table preferencias_secoes add column if not exists mensagens boolean not null default true;
alter table preferencias_secoes add column if not exists notificacoes boolean not null default true;

alter table preferencias_secoes enable row level security;

drop policy if exists "Utilizador vê as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador vê as suas próprias preferências de secções"
  on preferencias_secoes for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador cria as suas próprias preferências de secções"
  on preferencias_secoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador atualiza as suas próprias preferências de secções"
  on preferencias_secoes for update
  using (auth.uid() = user_id);
