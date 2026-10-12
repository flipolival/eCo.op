-- ============================================================
-- Fundador da cooperativa (como nas comunidades).
--  - Quem regista a cooperativa é o fundador e é sempre administrador.
--  - Só o fundador nomeia (e deixa de nomear) outros administradores.
-- Executar depois de migration_administradores_cooperativa.sql.
-- Seguro de executar mais de uma vez.
-- ============================================================

alter table cooperativas add column if not exists criado_por uuid references auth.users(id) on delete set null;

-- Cooperativas que já existiam: o fundador é o administrador mais antigo
-- (o que a migração anterior designou).
update cooperativas c
set criado_por = x.user_id
from (
  select distinct on (cooperativa_id) cooperativa_id, user_id
  from cooperativa_membros
  where e_admin = true
  order by cooperativa_id, criado_em, user_id
) x
where c.id = x.cooperativa_id and c.criado_por is null;

create or replace function public.fundador_de_cooperativa(p_cooperativa_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativas c
    where c.id = p_cooperativa_id and c.criado_por = p_user
  );
$$;

notify pgrst, 'reload schema';
