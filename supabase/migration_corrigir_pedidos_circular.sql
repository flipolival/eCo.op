-- ============================================================
-- Garante que "Pedir um material" (Roteiro de Materiais) consegue
-- publicar pedidos: cria a tabela pedidos_circular se faltar,
-- acrescenta colunas em falta, repõe as políticas de segurança e
-- as permissões, e pede ao Supabase para recarregar o esquema.
-- É seguro executar mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

create extension if not exists "uuid-ossp";

create table if not exists public.pedidos_circular (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

alter table public.pedidos_circular add column if not exists titulo text;
alter table public.pedidos_circular add column if not exists categoria text;
alter table public.pedidos_circular add column if not exists descricao text;
alter table public.pedidos_circular add column if not exists ativo boolean default true;
alter table public.pedidos_circular add column if not exists criado_em timestamptz default now();

create index if not exists idx_pedidos_circular_ativo on public.pedidos_circular(ativo);

alter table public.pedidos_circular enable row level security;

drop policy if exists "Pedidos do roteiro ativos são públicos" on public.pedidos_circular;
create policy "Pedidos do roteiro ativos são públicos"
  on public.pedidos_circular for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos do roteiro" on public.pedidos_circular;
create policy "Utilizador autenticado cria pedidos do roteiro"
  on public.pedidos_circular for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido do roteiro" on public.pedidos_circular;
create policy "Autor edita o seu pedido do roteiro"
  on public.pedidos_circular for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido do roteiro" on public.pedidos_circular;
create policy "Autor apaga o seu pedido do roteiro"
  on public.pedidos_circular for delete
  using (auth.uid() = user_id);

grant select on public.pedidos_circular to anon;
grant select, insert, update, delete on public.pedidos_circular to authenticated;

notify pgrst, 'reload schema';
