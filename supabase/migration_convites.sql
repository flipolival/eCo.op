-- ============================================================
-- Sistema de convites: durante esta fase de testes, só é possível
-- criar conta com um código de convite válido (por usar). Qualquer
-- utilizador registado pode gerar códigos e partilhá-los.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists convites (
  id uuid primary key default uuid_generate_v4(),
  codigo text not null unique,
  criado_por uuid references auth.users(id) on delete cascade not null,
  usado_por uuid references auth.users(id) on delete set null,
  usado_em timestamptz,
  criado_em timestamptz default now()
);

create index if not exists idx_convites_criado_por on convites(criado_por);
create index if not exists idx_convites_codigo on convites(codigo);

alter table convites enable row level security;

-- Qualquer pessoa (mesmo sem sessão) precisa de conseguir verificar se um
-- código existe e ainda não foi usado, no momento do registo — por isso
-- o select é público. Não expomos aqui nada sensível (só código/estado).
drop policy if exists "Qualquer pessoa pode verificar um código de convite" on convites;
create policy "Qualquer pessoa pode verificar um código de convite"
  on convites for select
  using (true);

drop policy if exists "Utilizador autenticado cria convites em seu nome" on convites;
create policy "Utilizador autenticado cria convites em seu nome"
  on convites for insert
  with check (auth.uid() = criado_por);
