-- ============================================================
-- Remove o estatuto de "fundador" das comunidades e das cooperativas.
--
--  - Quem criou uma comunidade/cooperativa deixa de ter privilégios
--    próprios: fica apenas como administrador (e_admin = true), como
--    qualquer outro administrador.
--  - Comunidades: qualquer administrador pode editar a comunidade,
--    gerar novo código de convite, nomear administradores, remover
--    membros que não sejam administradores e eliminar a comunidade.
--    Só o administrador geral da eCo.op destitui administradores
--    (rota /api/comunidade/destituir-admin) e remove administradores.
--  - Cooperativas: a mesma regra é aplicada nas rotas
--    /api/cooperativa/definir-admin e /api/cooperativa/remover-membro.
--  - As colunas comunidades.criado_por e cooperativas.criado_por
--    mantêm-se apenas como registo de quem criou; já não dão permissões.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de todas as migrações anteriores).
-- ============================================================

-- 1) Quem era fundador/a de uma comunidade passa a administrador/a explícito/a
--    (antes era administrador de forma implícita).
update comunidade_membros m
set e_admin = true
from comunidades c
where c.id = m.comunidade_id and c.criado_por = m.user_id and m.e_admin = false;

-- 2) Funções auxiliares.
-- Verdadeiro se a comunidade ainda não tem membros (momento da criação).
create or replace function public.comunidade_sem_membros(p_comunidade_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select not exists (
    select 1 from public.comunidade_membros m where m.comunidade_id = p_comunidade_id
  );
$$;

-- Administrador de comunidade = membro com e_admin = true (já não há fundador implícito).
create or replace function public.admin_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.comunidade_id = p_comunidade_id and m.user_id = p_user and m.e_admin = true
  );
$$;

-- Código de convite válido. Quem criou a comunidade só entra sem código no
-- momento da criação (enquanto não há membros); depois precisa do código como
-- qualquer pessoa.
create or replace function public.codigo_convite_valido(p_comunidade_id uuid, p_codigo text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id
      and (
        (c.criado_por = auth.uid() and public.comunidade_sem_membros(c.id))
        or c.codigo_convite = upper(trim(coalesce(p_codigo, '')))
      )
  );
$$;

-- 3) Políticas de comunidades.
drop policy if exists "Membros veem as suas comunidades" on comunidades;
create policy "Membros veem as suas comunidades"
  on comunidades for select
  using (
    public.membro_de_comunidade(id)
    or (criado_por = auth.uid() and public.comunidade_sem_membros(id))
  );

drop policy if exists "Fundador atualiza a comunidade" on comunidades;
drop policy if exists "Administradores atualizam a comunidade" on comunidades;
create policy "Administradores atualizam a comunidade"
  on comunidades for update
  using (public.admin_de_comunidade(id))
  with check (public.admin_de_comunidade(id));

-- (a política "Administradores apagam a comunidade" já usa admin_de_comunidade)

-- 4) Políticas de comunidade_membros.
-- Entrar: ninguém se nomeia administrador ao entrar, exceto quem cria a
-- comunidade, que entra como primeiro administrador.
drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
    and (
      coalesce(e_admin, false) = false
      or (
        public.comunidade_sem_membros(comunidade_id)
        and exists (
          select 1 from public.comunidades c
          where c.id = comunidade_id and c.criado_por = auth.uid()
        )
      )
    )
  );

-- Sair / remover membros: cada pessoa pode sair; um administrador remove
-- membros que não sejam administradores.
drop policy if exists "Sair ou remover membro da comunidade" on comunidade_membros;
create policy "Sair ou remover membro da comunidade"
  on comunidade_membros for delete
  using (
    user_id = auth.uid()
    or (
      public.admin_de_comunidade(comunidade_id)
      and not public.admin_de_comunidade(comunidade_id, user_id)
    )
  );

-- Nomear administradores: qualquer administrador (só pode pôr e_admin a true;
-- destituir é feito pela rota do administrador geral).
drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
drop policy if exists "Administradores nomeiam administradores" on comunidade_membros;
create policy "Administradores nomeiam administradores"
  on comunidade_membros for update
  using (public.admin_de_comunidade(comunidade_id))
  with check (public.admin_de_comunidade(comunidade_id) and e_admin = true);

-- 5) Já nada depende das funções de fundador.
drop function if exists public.fundador_de_comunidade(uuid, uuid);
drop function if exists public.fundador_de_cooperativa(uuid, uuid);

notify pgrst, 'reload schema';
