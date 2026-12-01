-- ============================================================
-- Guarda os termos que os utilizadores procuraram e não
-- encontraram, para aparecerem numa lista pública ("produtos
-- pedidos"). Os produtores podem marcar um termo como agora
-- disponível, o que notifica quem o pediu e mantém o termo
-- visível na lista (como "disponível") durante 30 dias.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists avisos_produtos (
  id uuid primary key default uuid_generate_v4(),
  termo text not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  estado text not null default 'pendente', -- pendente, disponivel
  marcado_disponivel_por uuid references auth.users(id) on delete set null,
  marcado_disponivel_em timestamptz,
  criado_em timestamptz default now()
);

create index if not exists idx_avisos_produtos_termo on avisos_produtos(termo);
create index if not exists idx_avisos_produtos_estado on avisos_produtos(estado);

alter table avisos_produtos enable row level security;

drop policy if exists "Avisos de produtos são públicos para leitura" on avisos_produtos;
create policy "Avisos de produtos são públicos para leitura"
  on avisos_produtos for select using (true);

drop policy if exists "Utilizador autenticado cria o seu próprio aviso" on avisos_produtos;
create policy "Utilizador autenticado cria o seu próprio aviso"
  on avisos_produtos for insert
  with check (auth.uid() = user_id);

-- Sem política de UPDATE: marcar um aviso como disponível faz-se no servidor
-- (/api/marcar-produto-disponivel, service role), que confirma que quem pede é
-- um produtor aprovado. Antes havia aqui um "for update using (true)" que
-- depois era removido por migration_avisos_produtos_restringir_update.sql; já
-- não se cria, para o resultado não depender da ordem das migrações.
drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;
