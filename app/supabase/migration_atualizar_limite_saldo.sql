-- ============================================================
-- Atualiza o limite mínimo de saldo de -100 para -10 boletos.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_carteiras drop constraint if exists saldo_minimo_check;
alter table boletos_carteiras add constraint saldo_minimo_check check (saldo >= -10);
