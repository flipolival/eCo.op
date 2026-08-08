-- ============================================================
-- "Segunda mão" passa a ser uma categoria normal do Mercado,
-- escolhível na página "Novo produto/serviço" tal como qualquer
-- outra (Fruta e Legumes, Artesanato, etc.), em vez de um fluxo
-- de publicação à parte.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias (nome, slug)
  values ('Segunda Mão', 'segunda-mao')
  on conflict (slug) do nothing;
