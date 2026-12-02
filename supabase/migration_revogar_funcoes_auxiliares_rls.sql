-- ============================================================
-- Funções auxiliares de RLS deixam de ser executáveis por "anon".
--
-- admin_de_cooperativa, admin_de_comunidade, mensalidade_ok,
-- pode_publicar_como_produtor (e fundador_de_*, se ainda existirem
-- numa base antiga) são SECURITY DEFINER, recebem um user_id
-- arbitrário e não tinham "revoke": com a chave anónima (que vai no
-- browser) qualquer pessoa podia chamar /rest/v1/rpc/<função> com o
-- UUID de alguém e saber se é administrador ou se tem a mensalidade
-- em dia.
--
-- Verificado antes de revogar (migrações em supabase/):
--   * Só são usadas em políticas de ESCRITA (insert/update/delete e
--     o with check de "Produtor gere os seus produtos"), nunca em
--     políticas de leitura. Para anon, escrever já falhava; passa a
--     falhar com "permission denied for function" em vez de "violates
--     row-level security policy".
--   * pode_gerir_ficheiro_avatar() (storage) é SECURITY DEFINER e
--     chama admin_de_cooperativa/admin_de_comunidade com os
--     privilégios do dono: não é afetada.
--   * app/api/cooperativa/definir-cobertura chama admin_de_cooperativa
--     com o cliente de serviço: mantém service_role.
--   * "authenticated" mantém a execução: as políticas correm com o
--     papel de quem pede e precisam dela. Por isso uma pessoa com
--     sessão continua a poder chamar estas funções com um UUID à
--     escolha (ver nota no fim).
--
-- Percorre todas as sobrecargas pelo nome, por isso não depende da
-- assinatura exata em cada base. Seguro de repetir.
-- Executar no editor SQL do Supabase.
-- ============================================================

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure::text as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (
        p.proname in (
          'admin_de_cooperativa',
          'admin_de_comunidade',
          'mensalidade_ok',
          'pode_publicar_como_produtor'
        )
        or p.proname like 'fundador\_de\_%'
      )
  loop
    execute format('revoke all on function %s from public, anon', f.assinatura);
    -- Explícito, para não depender dos privilégios por omissão do Supabase.
    execute format('grant execute on function %s to authenticated, service_role', f.assinatura);
  end loop;
end
$$;

-- ------------------------------------------------------------
-- VERIFICAÇÃO (anon deve dar false; authenticated e service_role true):
--   select p.oid::regprocedure as funcao,
--          has_function_privilege('anon', p.oid, 'execute') as anon,
--          has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
--          has_function_privilege('service_role', p.oid, 'execute') as service_role
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public'
--     and p.proname in ('admin_de_cooperativa', 'admin_de_comunidade',
--                       'mensalidade_ok', 'pode_publicar_como_produtor');
--
-- NOTA: com sessão iniciada continua a ser possível chamar estas funções
-- com o UUID de outra pessoa. Para fechar isso é preciso reescrever as
-- políticas que passam o user_id de terceiros (p.ex. "Sair ou remover
-- membro da comunidade") e separar uma versão interna, só para o servidor.
-- ------------------------------------------------------------
