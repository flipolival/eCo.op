-- ============================================================
-- Permite que um utilizador remova o seu próprio aviso de
-- produto pedido (tabela avisos_produtos), tal como já podia
-- remover pedidos_servicos, pedidos_biblioteca e pedidos_circular.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador remove o seu próprio aviso" on avisos_produtos;
create policy "Utilizador remove o seu próprio aviso"
  on avisos_produtos for delete
  using (auth.uid() = user_id);
