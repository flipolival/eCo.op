-- ============================================================
-- Adiciona o campo "regiao" à tabela produtores: guarda o
-- polígono (lista de pontos {lat,lng}) desenhado no mapa,
-- usado pelo filtro de região dos consumidores em /produtos.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtores add column if not exists regiao jsonb;
