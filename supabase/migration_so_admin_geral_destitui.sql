-- ============================================================
-- Só o administrador geral da eCo.op (apoio@ecoop-app.com) pode
-- retirar o título de administrador a um membro de uma comunidade
-- ou de uma cooperativa.
--
--  - A conta apoio@ecoop-app.com fica marcada como administradora
--    geral (perfis.eh_admin = true).
--  - Nas comunidades, o fundador continua a poder NOMEAR administradores
--    (e_admin passa a true), mas já não consegue pôr e_admin a false:
--    a destituição faz-se pela rota /api/comunidade/destituir-admin,
--    que só aceita administradores gerais.
--  - Nas cooperativas a regra é aplicada na rota /api/cooperativa/definir-admin.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de migration_admin_cooperativa.sql e migration_comunidades_administradores.sql).
-- ============================================================

update perfis set eh_admin = true
where user_id = (select id from auth.users where lower(email) = 'apoio@ecoop-app.com');

drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
create policy "Fundador nomeia administradores"
  on comunidade_membros for update
  using (public.fundador_de_comunidade(comunidade_id))
  with check (public.fundador_de_comunidade(comunidade_id) and e_admin = true);

notify pgrst, 'reload schema';
