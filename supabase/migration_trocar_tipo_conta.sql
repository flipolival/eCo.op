-- ============================================================
-- Até agora só era possível escolher entre consumidor/negócio/
-- produtor no momento do registo — uma conta já criada não tinha
-- forma de mudar de tipo. Isto acrescenta a política que falta
-- para que uma conta já autenticada possa criar a sua própria
-- linha de mensalidade (o período de teste de 60 dias) ao
-- tornar-se produtor ou negócio, tal como o trigger de registo já
-- faz — espelha a política "Produtor cria o próprio registo" já
-- existente para a tabela produtores.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador cria a sua própria mensalidade" on mensalidades;
create policy "Utilizador cria a sua própria mensalidade"
  on mensalidades for insert
  with check (auth.uid() = user_id);
