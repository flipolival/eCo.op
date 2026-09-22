-- ============================================================
-- Remove o sistema de códigos de convite: já não é exigido nenhum
-- código para criar conta na eCo.op, por isso a tabela "convites"
-- deixou de ser usada em qualquer parte da aplicação.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop table if exists convites;
