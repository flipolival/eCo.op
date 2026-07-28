-- ============================================================
-- Perfil de comunidade (foto) e mensagens de grupo entre membros
-- da mesma comunidade — equivalente ao que já existe para
-- cooperativas, mas para as comunidades criadas por utilizadores
-- (ver migration_comunidades.sql).
-- ============================================================

alter table comunidades add column if not exists foto_url text;

create table if not exists mensagens_comunidade (
  id uuid primary key default uuid_generate_v4(),
  comunidade_id uuid references comunidades(id) on delete cascade not null,
  autor_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_comunidade_comunidade on mensagens_comunidade(comunidade_id);

alter table mensagens_comunidade enable row level security;

-- Reaproveita a função public.membro_de_comunidade(uuid), já criada em
-- migration_comunidades.sql, para verificar a membership.
drop policy if exists "Membros veem as mensagens da comunidade" on mensagens_comunidade;
create policy "Membros veem as mensagens da comunidade"
  on mensagens_comunidade for select
  using (public.membro_de_comunidade(comunidade_id));

drop policy if exists "Membros escrevem na comunidade" on mensagens_comunidade;
create policy "Membros escrevem na comunidade"
  on mensagens_comunidade for insert
  with check (auth.uid() = autor_id and public.membro_de_comunidade(comunidade_id));
