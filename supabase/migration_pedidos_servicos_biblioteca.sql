-- ============================================================
-- Cria as tabelas para "Pedir um serviço" (Banco de Serviços)
-- e "Pedir algo" (Biblioteca de Coisas): um quadro de pedidos
-- onde a comunidade publica o que precisa, e outros podem
-- responder diretamente (a resposta chega como notificação).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists pedidos_servicos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_servicos_ativo on pedidos_servicos(ativo);

alter table pedidos_servicos enable row level security;

drop policy if exists "Pedidos de serviço ativos são públicos" on pedidos_servicos;
create policy "Pedidos de serviço ativos são públicos"
  on pedidos_servicos for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos de serviço" on pedidos_servicos;
create policy "Utilizador autenticado cria pedidos de serviço"
  on pedidos_servicos for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido de serviço" on pedidos_servicos;
create policy "Autor edita o seu pedido de serviço"
  on pedidos_servicos for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido de serviço" on pedidos_servicos;
create policy "Autor apaga o seu pedido de serviço"
  on pedidos_servicos for delete
  using (auth.uid() = user_id);

create table if not exists pedidos_biblioteca (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_biblioteca_ativo on pedidos_biblioteca(ativo);

alter table pedidos_biblioteca enable row level security;

drop policy if exists "Pedidos de biblioteca ativos são públicos" on pedidos_biblioteca;
create policy "Pedidos de biblioteca ativos são públicos"
  on pedidos_biblioteca for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos de biblioteca" on pedidos_biblioteca;
create policy "Utilizador autenticado cria pedidos de biblioteca"
  on pedidos_biblioteca for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido de biblioteca" on pedidos_biblioteca;
create policy "Autor edita o seu pedido de biblioteca"
  on pedidos_biblioteca for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido de biblioteca" on pedidos_biblioteca;
create policy "Autor apaga o seu pedido de biblioteca"
  on pedidos_biblioteca for delete
  using (auth.uid() = user_id);
