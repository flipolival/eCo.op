-- ============================================================
-- Ajudadas: permite que uma ajudada dure vários dias (data de
-- início em "prazo", data de fim opcional em "data_fim") e
-- acrescenta um campo de localização.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists data_fim date;
alter table jeira_projetos add column if not exists localizacao text;
