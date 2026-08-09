-- ============================================================
-- Acrescenta a secção Ajudadas às preferências de secções visíveis,
-- para poder ser desativada tal como as restantes secções.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_secoes add column if not exists ajudadas boolean not null default true;
