-- ============================================================
-- Corrige um bug: ao concluir uma troca no Banco de Serviços ou
-- aceitar um empréstimo na Biblioteca, o sistema tenta criar a
-- carteira de boletos da OUTRA pessoa (se for a primeira vez que
-- ela recebe boletos). A política de insert anterior só permitia
-- criar a própria carteira, o que bloqueava esta criação e fazia
-- com que os boletos ganhos nunca ficassem corretamente
-- registados no saldo/histórico de quem prestou o serviço ou
-- emprestou o item.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- ATENÇÃO (segurança): esta migração já NÃO recria a política de insert
-- "with check (true)" que aqui existia. Essa política deixava qualquer pessoa
-- com a chave anon criar carteiras, e ficava à espera de um "grant insert"
-- para ser explorável. As carteiras são criadas pelas funções seguras de
-- migration_boletos_transferencia_segura.sql (security definer), por isso
-- nenhuma política de insert é necessária — e o resultado é o mesmo seja qual
-- for a ordem em que as duas migrações forem corridas.
drop policy if exists "Utilizador cria a própria carteira" on boletos_carteiras;
drop policy if exists "Carteiras podem ser criadas ao concluir uma transação" on boletos_carteiras;
