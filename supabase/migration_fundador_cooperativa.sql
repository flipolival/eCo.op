-- ============================================================
-- Fundador da cooperativa (como nas comunidades).
--  - Quem regista a cooperativa é o fundador e é sempre administrador.
--  - Só o fundador nomeia (e deixa de nomear) outros administradores.
-- Executar depois de migration_administradores_cooperativa.sql.
-- Seguro de executar mais de uma vez.
-- ============================================================

alter table cooperativas add column if not exists criado_por uuid references auth.users(id) on delete set null;

-- 1) Fundador = quem registou a cooperativa (pedido de registo confirmado), se se souber.
update cooperativas c
set criado_por = x.user_id
from (
  select distinct on (public.normalizar_nome_cooperativa(nome)) public.normalizar_nome_cooperativa(nome) as chave, user_id
  from cooperativa_registos
  where estado = 'confirmado'
  order by public.normalizar_nome_cooperativa(nome), criado_em
) x
where public.normalizar_nome_cooperativa(c.nome) = x.chave;

-- O fundador é sempre administrador (se for membro).
update cooperativa_membros m
set e_admin = true
from cooperativas c
where c.id = m.cooperativa_id and c.criado_por = m.user_id and m.e_admin = false;

-- 2) As restantes: o administrador mais antigo (o que a migração anterior designou).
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
