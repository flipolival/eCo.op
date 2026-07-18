-- ============================================================
-- As categorias de notificação "pedidos" e "encomendas_trocas"
-- misturavam eventos de várias secções (Mercado, Banco de
-- Serviços, Biblioteca de Coisas), o que impedia desativar as
-- notificações de uma secção sem afetar as outras.
--
-- Esta migração separa-as em categorias específicas por secção:
--   - encomendas_mercado   → Mercado (novas encomendas, estados)
--   - pedidos_servicos     → Banco de Serviços (pedidos de troca, estados)
--   - pedidos_biblioteca   → Biblioteca de Coisas (pedidos de empréstimo, estados)
--
-- As colunas antigas 'pedidos' e 'encomendas_trocas' deixam de ser
-- usadas pelo código mas ficam na tabela (não é preciso removê-las).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists encomendas_mercado boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca boolean not null default true;

-- Migra o valor das colunas antigas para as novas, para quem já tinha
-- desativado algo antes desta separação existir.
alter table preferencias_notificacoes add column if not exists pedidos_circular boolean not null default true;

update preferencias_notificacoes set
  encomendas_mercado = encomendas_trocas,
  pedidos_servicos = pedidos,
  pedidos_biblioteca = pedidos
where true;
