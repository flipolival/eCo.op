-- ============================================================
-- Fecha políticas abertas que ficaram de migrações antigas.
--
-- Idempotente: pode correr-se em qualquer altura e em qualquer ordem
-- relativamente às outras migrações (não depende de nenhuma delas).
--
--   1. boletos_carteiras: "with check (true)" no insert (criado por
--      migration_corrigir_criacao_carteiras.sql, antes da correção). Hoje o
--      REVOKE de migration_boletos_transferencia_segura.sql protege, mas a
--      política não devia existir: bastava um "grant insert" por engano.
--   2. avisos_produtos: "for update using (true)".
--   3. interessados_negocio: "for insert with check (true)", que permitia
--      inserir direto do browser sem passar pelo rate-limit da rota
--      /api/interessados-negocio (que já grava com a service role).
--
-- Também repete o REVOKE nas carteiras e transações, para o estado final
-- ficar certo mesmo que a migração de transferência segura tenha corrido
-- antes da que recriava a política.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador cria a própria carteira" on boletos_carteiras;
drop policy if exists "Carteiras podem ser criadas ao concluir uma transação" on boletos_carteiras;
revoke insert, update, delete, truncate on boletos_carteiras from anon, authenticated;
revoke insert, update, delete, truncate on boletos_transacoes from anon, authenticated;

drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;

drop policy if exists "Qualquer pessoa pode inscrever-se na lista de negócio" on interessados_negocio;
