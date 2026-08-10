-- ============================================================
-- Notifica automaticamente cada utilizador (consumidor, negócio ou
-- produtor), por notificação na app e por email, quando o saldo de
-- boletos que não usa há algum tempo tiver desvalorizado 10%, 25%,
-- 50%, 75% ou 90% desde a última transação de uso.
--
-- - Nova categoria de preferências "boletos" (ligada por omissão,
--   como as restantes categorias importantes — só as "novidades da
--   comunidade" vêm desligadas por omissão).
-- - "ultimo_limiar_notificado" guarda o maior limiar já avisado
--   desde a última transação de uso, para não repetir o aviso a
--   cada execução da verificação periódica; é reposto a 0 sempre
--   que a carteira volta a ser usada (crédito ou débito).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists boletos boolean not null default true;
alter table preferencias_notificacoes add column if not exists boletos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists boletos_push boolean not null default true;

alter table boletos_carteiras add column if not exists ultimo_limiar_notificado numeric not null default 0;
