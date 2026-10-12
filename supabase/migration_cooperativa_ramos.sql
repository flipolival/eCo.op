-- ============================================================
-- Ramos da cooperativa (Código Cooperativo, Lei n.º 119/2015, art. 4.º).
-- Escolha múltipla: guarda os slugs dos ramos (ver lib/ramosCooperativa.ts).
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists ramos text[] not null default '{}';
alter table cooperativa_registos add column if not exists ramos text[] not null default '{}';

notify pgrst, 'reload schema';
