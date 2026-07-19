-- ============================================================
-- Cria as tabelas de preferências de negócio, usadas em
-- app/negocio/preferencias — não existiam no schema, apesar de
-- o código já as usar (bug: a funcionalidade falhava em runtime
-- com "relation does not exist").
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_negocio (
  user_id uuid primary key references auth.users(id) on delete cascade,
  frequencia_preferida text,
  tamanho_tipico_kg numeric,
  tamanho_tipico_unidade text default 'kg',
  observacoes text,
  atualizado_em timestamptz default now()
);

alter table preferencias_negocio enable row level security;

drop policy if exists "Negócio vê as suas próprias preferências" on preferencias_negocio;
create policy "Negócio vê as suas próprias preferências"
  on preferencias_negocio for select
  using (auth.uid() = user_id);

drop policy if exists "Negócio cria as suas próprias preferências" on preferencias_negocio;
create policy "Negócio cria as suas próprias preferências"
  on preferencias_negocio for insert
  with check (auth.uid() = user_id);

drop policy if exists "Negócio atualiza as suas próprias preferências" on preferencias_negocio;
create policy "Negócio atualiza as suas próprias preferências"
  on preferencias_negocio for update
  using (auth.uid() = user_id);

create table if not exists preferencias_negocio_categorias (
  user_id uuid references auth.users(id) on delete cascade not null,
  categoria_id uuid references categorias(id) on delete cascade not null,
  primary key (user_id, categoria_id)
);

alter table preferencias_negocio_categorias enable row level security;

drop policy if exists "Negócio vê as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio vê as suas categorias preferidas"
  on preferencias_negocio_categorias for select
  using (auth.uid() = user_id);

drop policy if exists "Negócio gere as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio gere as suas categorias preferidas"
  on preferencias_negocio_categorias for insert
  with check (auth.uid() = user_id);

drop policy if exists "Negócio remove as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio remove as suas categorias preferidas"
  on preferencias_negocio_categorias for delete
  using (auth.uid() = user_id);
