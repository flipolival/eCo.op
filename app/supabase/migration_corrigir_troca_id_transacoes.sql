-- ============================================================
-- Corrige um bug em que as transações de boletos originadas no
-- Mercado (compra de produtos) nunca ficavam registadas no
-- histórico. A coluna 'troca_id' de boletos_transacoes tinha uma
-- referência de chave estrangeira que só aceitava IDs da tabela
-- boletos_trocas — mas as compras do Mercado usam o ID da tabela
-- 'encomendas', que não existe ali. Isso fazia a inserção da
-- transação falhar silenciosamente (o saldo mudava, mas o
-- histórico ficava incompleto).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_transacoes drop constraint if exists boletos_transacoes_troca_id_fkey;
