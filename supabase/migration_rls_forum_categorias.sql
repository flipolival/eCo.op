-- ============================================================
-- Ativa a RLS (Row Level Security) em falta na tabela
-- forum_categorias — esta tabela nunca teve RLS ativado, o que
-- a deixava totalmente aberta a inserções/alterações por
-- qualquer pessoa (mesmo sem sessão), diretamente pela API do
-- Supabase, e não só através da app.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table forum_categorias enable row level security;

drop policy if exists "Categorias do fórum são públicas para leitura" on forum_categorias;
create policy "Categorias do fórum são públicas para leitura"
  on forum_categorias for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias" on forum_categorias;
create policy "Qualquer utilizador autenticado pode criar categorias"
  on forum_categorias for insert
  with check (auth.uid() is not null);
