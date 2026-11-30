-- ============================================================
-- Fecha o UPDATE de avisos_produtos.
--
-- A política "Produtores podem marcar avisos como disponíveis" era
-- `for update using (true)`: qualquer pessoa (até sem sessão, com a chave
-- anon) podia alterar qualquer coluna de qualquer aviso — por exemplo
-- mudar o `user_id` ou o `termo`, ou marcar tudo como disponível.
--
-- Sem política de UPDATE, a RLS bloqueia todos os updates feitos pelo
-- browser. Marcar como disponível passa a fazer-se em
-- /api/marcar-produto-disponivel (servidor, service role), que confirma que
-- quem pede é um produtor aprovado e só altera os 3 campos esperados.
-- Os selects, inserts e deletes mantêm-se como estavam.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;
