-- ============================================================
-- Permite indicar o logo/foto da cooperativa já no pedido de
-- registo. Quando um administrador confirma o pedido, o logo
-- passa para cooperativas.foto_url.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativa_registos add column if not exists foto_url text;

notify pgrst, 'reload schema';
