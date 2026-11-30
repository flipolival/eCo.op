-- ============================================================
-- RESPOSTA A UMA FUGA DE DADOS (dump de produção que esteve no git)
-- Script de OPERAÇÃO, não é uma migração: não o guardes na pasta
-- supabase/ nem o corras automaticamente. Executar uma vez, no
-- editor SQL do Supabase do projeto de PRODUÇÃO.
--
-- O dump continha 19 refresh tokens ainda válidos e os hashes bcrypt
-- das passwords de 22 contas.
-- ============================================================

-- 1) Termina TODAS as sessões. Os refresh tokens deixam de servir e
--    todas as pessoas têm de voltar a iniciar sessão. (Os access
--    tokens já emitidos expiram sozinhos, por omissão em 1 hora.)
delete from auth.refresh_tokens;
delete from auth.sessions;
delete from auth.flow_state;
delete from auth.one_time_tokens;

-- 2) Invalida as passwords atuais: ficam todas com um valor aleatório
--    que ninguém conhece. Cada pessoa tem de usar "Esqueci-me da
--    palavra-passe" para definir uma nova. Corre este passo se o
--    repositório for ou já foi público, ou se tiveres dúvidas.
--    (Contas que só entram por Google/OAuth não são afetadas.)
update auth.users
   set encrypted_password = extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf'))
 where encrypted_password is not null and encrypted_password <> '';

-- 3) Opcional: apaga as subscrições push do dump. As pessoas voltam
--    a ativar as notificações quando a app lho pedir.
-- delete from public.push_subscriptions;
