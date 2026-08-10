-- ============================================================
-- Renomeia a categoria "Outros" do Mercado para "Outra" (concordância
-- de género com "categoria"). Não afeta os produtos já associados a
-- ela, já que a relação é feita pelo id, não pelo nome.
-- Executar no editor SQL do Supabase.
-- ============================================================

update categorias set nome = 'Outra' where nome = 'Outros' and slug = 'outros';
