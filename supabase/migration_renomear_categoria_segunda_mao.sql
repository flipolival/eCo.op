-- ============================================================
-- Renomeia a categoria "Segunda Mão" do Mercado para "2ª mão",
-- consistente com o resto da interface (separador "2ª mão", botão
-- "Adicionar artigo em 2ª mão"). Não afeta os produtos já associados
-- a ela, já que a relação é feita pelo id, não pelo nome.
-- Executar no editor SQL do Supabase.
-- ============================================================

update categorias set nome = '2ª mão' where nome = 'Segunda Mão' and slug = 'segunda-mao';
