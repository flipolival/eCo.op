-- ============================================================
-- Administradores de comunidade.
--  - Quem criou a comunidade (comunidades.criado_por) é o fundador e é
--    sempre administrador.
--  - O fundador pode nomear (e deixar de nomear) outros membros como
--    administradores (comunidade_membros.e_admin).
--  - Só os administradores podem eliminar a comunidade e remover membros:
--      * o fundador pode remover qualquer membro;
--      * um administrador pode remover membros que não sejam administradores.
--  - Qualquer pessoa continua a poder sair da comunidade por si.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de migration_comunidades.sql).
-- ============================================================

alter table comunidade_membros add column if not exists e_admin boolean not null default false;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for o fundador.
create or replace function public.fundador_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id and c.criado_por = p_user
  );
$$;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for fundador ou
-- administrador nomeado.
create or replace function public.admin_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.fundador_de_comunidade(p_comunidade_id, p_user)
    or exists (
      select 1 from public.comunidade_membros m
      where m.comunidade_id = p_comunidade_id and m.user_id = p_user and m.e_admin = true
    );
$$;

-- Eliminar a comunidade: fundador ou administradores.
drop policy if exists "Fundador apaga a comunidade" on comunidades;
drop policy if exists "Administradores apagam a comunidade" on comunidades;
create policy "Administradores apagam a comunidade"
  on comunidades for delete
  using (public.admin_de_comunidade(id));

-- Entrar: ninguém se pode nomear administrador ao entrar.
drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and coalesce(e_admin, false) = false
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
  );

-- Sair / remover membros.
drop policy if exists "Utilizador sai de uma comunidade" on comunidade_membros;
drop policy if exists "Sair ou remover membro da comunidade" on comunidade_membros;
create policy "Sair ou remover membro da comunidade"
  on comunidade_membros for delete
  using (
    user_id = auth.uid()
    or public.fundador_de_comunidade(comunidade_id)
    or (
      public.admin_de_comunidade(comunidade_id)
      and not public.admin_de_comunidade(comunidade_id, user_id)
    )
  );

-- Nomear / deixar de nomear administradores: só o fundador.
drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
create policy "Fundador nomeia administradores"
  on comunidade_membros for update
  using (public.fundador_de_comunidade(comunidade_id))
  with check (public.fundador_de_comunidade(comunidade_id));

notify pgrst, 'reload schema';
