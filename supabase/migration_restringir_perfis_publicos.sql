-- ============================================================
-- A tabela "perfis" (nome, foto, localidade, telefone, website)
-- estava com a política "using (true)", que a tornava legível por
-- qualquer pedido à API do Supabase, mesmo sem sessão iniciada —
-- incluindo através da anon key pública, usada no browser. Restringe
-- a leitura a pedidos autenticados (qualquer utilizador com sessão
-- iniciada continua a poder ver os perfis de outros, como já
-- acontecia; só deixa de estar acessível a quem não tem conta).
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Perfis são públicos" on perfis;

create policy "Perfis visíveis para quem tem sessão iniciada"
  on perfis for select using (auth.uid() is not null);
