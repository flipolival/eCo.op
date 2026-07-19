-- ============================================================
-- Correção direta: garante que TODAS as colunas que a app espera
-- em preferencias_notificacoes existem, sem tocar em políticas
-- (que já devem estar criadas). Seguro de correr quantas vezes
-- quiseres.
-- ============================================================

alter table preferencias_notificacoes add column if not exists pedidos boolean not null default true;
alter table preferencias_notificacoes add column if not exists encomendas_trocas boolean not null default true;
alter table preferencias_notificacoes add column if not exists forum boolean not null default true;
alter table preferencias_notificacoes add column if not exists comentarios boolean not null default true;
alter table preferencias_notificacoes add column if not exists email_ativado boolean not null default false;
alter table preferencias_notificacoes add column if not exists mensagens boolean not null default true;

alter table preferencias_notificacoes add column if not exists encomendas_mercado boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_circular boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_produtos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_servicos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares boolean not null default false;

alter table preferencias_notificacoes add column if not exists push_ativado boolean not null default false;

-- Copia os valores das colunas antigas para as novas, só para quem
-- já tinha desativado algo antes desta separação existir (não faz
-- mal correr mesmo que não haja dados para migrar).
update preferencias_notificacoes set
  encomendas_mercado = encomendas_trocas,
  pedidos_servicos = pedidos,
  pedidos_biblioteca = pedidos
where true;
