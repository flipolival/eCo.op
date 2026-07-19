-- ============================================================
-- Adiciona à tabela de transações o saldo que o utilizador tinha
-- imediatamente antes de cada transação, para dar contexto ao
-- histórico (em vez de mostrar só o valor movimentado).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_transacoes add column if not exists saldo_antes numeric(10,4);
