-- ============================================================
-- A edição de perfil só permitia mudar nome, localidade e (para
-- produtores) o telefone do negócio. Acrescenta uma página
-- pessoal / website (público, mostrado no perfil).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists website text;
