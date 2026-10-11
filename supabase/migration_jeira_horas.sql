-- ============================================================
-- Ajudadas: além das datas, permite indicar a hora de início
-- (hora_inicio) e a hora de fim (hora_fim), ambas opcionais.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists hora_inicio time;
alter table jeira_projetos add column if not exists hora_fim time;
