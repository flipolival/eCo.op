-- ============================================================
-- Permite escolher, por categoria, se cada tipo de notificação
-- deve chegar por email e/ou por push — em vez de um único
-- interruptor geral que se aplica a tudo.
--
-- Os interruptores gerais (email_ativado, push_ativado) continuam a
-- existir e funcionam como "disjuntor principal": se estiverem
-- desligados, não se envia nada por esse canal, seja qual for a
-- categoria. As colunas novas abaixo servem para desligar canais
-- específicos só para certas categorias, mantendo tudo o resto ligado
-- (por isso o valor por omissão é "true" — não muda o comportamento
-- de quem já usa a app).
-- ============================================================

alter table preferencias_notificacoes add column if not exists encomendas_mercado_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists encomendas_mercado_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_servicos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_biblioteca_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_circular_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_circular_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists forum_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists forum_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists comentarios_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists comentarios_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists mensagens_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists mensagens_push boolean not null default true;

-- O mesmo para as categorias de "novidades" (novos produtos, etc.)
alter table preferencias_notificacoes add column if not exists novos_produtos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_produtos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_servicos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_servicos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_materiais_circulares_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares_push boolean not null default true;
