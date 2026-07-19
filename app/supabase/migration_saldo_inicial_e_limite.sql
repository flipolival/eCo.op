-- ============================================================
-- 1. Novos utilizadores passam a começar com 100 boletos de
--    boas-vindas (em vez de 10).
-- 2. Nenhum utilizador pode ficar com saldo abaixo de -100
--    boletos (limite de crédito).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_carteiras alter column saldo set default 100;

alter table boletos_carteiras
  add constraint saldo_minimo_check check (saldo >= -100);
