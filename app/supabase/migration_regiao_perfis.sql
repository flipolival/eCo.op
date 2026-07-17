-- ============================================================
-- Adiciona o campo "regiao" à tabela perfis, para que
-- consumidores/negócios também possam desenhar a sua área de
-- interesse no mapa (ex: para receberem sugestões de produtores
-- dessa zona).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists regiao jsonb;
