-- ============================================================
-- Acrescenta a hora de chegada (opcional) às boleias, a par da
-- hora de partida já existente.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists hora_chegada time;
