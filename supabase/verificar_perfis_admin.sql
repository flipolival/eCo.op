-- Correr no SQL Editor do Supabase (produção). Só leitura.

-- 1) O trigger existe e está ativo? (tgenabled = 'O' => ativo)
--    Tem de aparecer: trg_proteger_colunas_perfis
select tgname, tgenabled
from pg_trigger
where tgrelid = 'public.perfis'::regclass and not tgisinternal;

-- 2) A função existe?
select proname from pg_proc
where proname = 'proteger_colunas_perfis' and pronamespace = 'public'::regnamespace;

-- 3) Auditoria: administradores atuais (só devem aparecer pessoas que deviam)
select user_id, nome_exibicao from public.perfis where eh_admin = true;

-- 4) Auditoria: membros confirmados / com mensalidade coberta
select user_id, nome_exibicao, cooperativa_nome
from public.perfis
where cooperativa_confirmada = true or cooperativa_coberto = true;
