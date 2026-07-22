-- ============================================================
-- As categorias de "Novidades da comunidade" já vinham desativadas
-- por omissão, mas os canais (email/push) delas vinham com "true"
-- por omissão — o que não faz sentido, e pode confundir visualmente
-- (checkboxes de email/push marcadas por baixo de uma categoria
-- desmarcada). Corrige o valor por omissão da coluna para "false".
-- Não afeta quem já tenha uma preferência guardada explicitamente.
-- ============================================================

alter table preferencias_notificacoes alter column novos_produtos_email set default false;
alter table preferencias_notificacoes alter column novos_produtos_push set default false;
alter table preferencias_notificacoes alter column novos_servicos_email set default false;
alter table preferencias_notificacoes alter column novos_servicos_push set default false;
alter table preferencias_notificacoes alter column novos_itens_biblioteca_email set default false;
alter table preferencias_notificacoes alter column novos_itens_biblioteca_push set default false;
alter table preferencias_notificacoes alter column novos_materiais_circulares_email set default false;
alter table preferencias_notificacoes alter column novos_materiais_circulares_push set default false;
