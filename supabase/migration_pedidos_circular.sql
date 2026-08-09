-- ============================================================
-- Cria a tabela para "Pedir um material" no Roteiro de Materiais:
-- o mesmo tipo de quadro de pedidos já existente no Banco de
-- Serviços e na Biblioteca de Coisas (ver
-- migration_pedidos_servicos_biblioteca.sql), aplicado à cadeia
-- circular de materiais.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists pedidos_circular (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_circular_ativo on pedidos_circular(ativo);

alter table pedidos_circular enable row level security;

drop policy if exists "Pedidos do roteiro ativos são públicos" on pedidos_circular;
create policy "Pedidos do roteiro ativos são públicos"
  on pedidos_circular for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos do roteiro" on pedidos_circular;
create policy "Utilizador autenticado cria pedidos do roteiro"
  on pedidos_circular for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido do roteiro" on pedidos_circular;
create policy "Autor edita o seu pedido do roteiro"
  on pedidos_circular for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido do roteiro" on pedidos_circular;
create policy "Autor apaga o seu pedido do roteiro"
  on pedidos_circular for delete
  using (auth.uid() = user_id);
