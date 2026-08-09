-- ============================================================
-- Associa a localização de uma Ajudada a um mapa (mesmo formato
-- usado em produtores/materiais_circulares/perfis): guarda o
-- polígono desenhado, além do nome de texto já existente em
-- jeira_projetos.localizacao.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists regiao jsonb;
