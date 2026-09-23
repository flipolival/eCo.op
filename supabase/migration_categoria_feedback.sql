-- ============================================================
-- Categoria do fórum "Feedback sobre a eCo.op", usada para recolher
-- comentários e sugestões de melhoria. Quando alguém cria um tópico
-- nesta categoria, a equipa (apoio@ecoop-app.com) é notificada — ver
-- app/api/notificar-feedback-forum/route.ts.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into forum_categorias (nome, slug, descricao) values
  ('Feedback sobre a eCo.op', 'feedback-ecoop', 'Comentários, sugestões de melhoria e ideias para a plataforma.')
on conflict (nome) do nothing;
