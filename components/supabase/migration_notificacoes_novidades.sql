-- ============================================================
-- Novas categorias de notificação, desligadas por omissão (para
-- não bombardear quem não pediu): avisar quando alguém publica um
-- novo produto no Mercado, um novo serviço (ou pedido de serviço)
-- no Banco de Serviços, ou um novo item (ou pedido) na Biblioteca
-- de Coisas.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists novos_produtos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_servicos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca boolean not null default false;
