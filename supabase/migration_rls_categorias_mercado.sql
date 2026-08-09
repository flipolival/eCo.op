-- ============================================================
-- A tabela categorias (categorias do Mercado) nunca teve RLS
-- ativado no esquema base. Se a proteção "Restringir tabelas
-- públicas" tiver sido ligada no projeto Supabase sem uma política
-- de insert correspondente, criar uma categoria nova a partir do
-- formulário "Novo produto/serviço" falha silenciosamente — a
-- categoria não fica gravada e por isso não aparece na lista.
-- Este script é idempotente e seguro correr independentemente do
-- estado atual da RLS nesta tabela.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table categorias enable row level security;

drop policy if exists "Categorias do Mercado são públicas para leitura" on categorias;
create policy "Categorias do Mercado são públicas para leitura"
  on categorias for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias do Mercado" on categorias;
create policy "Qualquer utilizador autenticado pode criar categorias do Mercado"
  on categorias for insert
  with check (auth.uid() is not null);
