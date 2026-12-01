-- ============================================================
-- Remove a categoria do fórum "Feedback sobre a eCo.op".
-- Os tópicos que já estavam nela passam para a categoria "Geral"
-- (ou ficam sem categoria, se "Geral" não existir), para não se
-- perderem. Executar no editor SQL do Supabase.
-- ============================================================

update forum_topicos
set categoria_id = (select id from forum_categorias where slug = 'geral' limit 1)
where categoria_id in (
  select id from forum_categorias
  where slug = 'feedback-ecoop' or lower(nome) = 'feedback sobre a eco.op'
);

delete from forum_categorias
where slug = 'feedback-ecoop' or lower(nome) = 'feedback sobre a eco.op';
