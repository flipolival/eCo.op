-- ============================================================
-- Administradores de cooperativa.
--  - Os pedidos de entrada numa cooperativa passam a ser confirmados
--    ou rejeitados pelos administradores dessa cooperativa (e não
--    pela administração geral da eCo.op).
--  - Quem regista uma cooperativa nova (confirmada pela administração
--    geral) fica como primeiro administrador.
--  - Um administrador pode nomear outros membros como administradores.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativa_membros add column if not exists e_admin boolean not null default false;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for administrador da cooperativa.
create or replace function public.admin_de_cooperativa(p_cooperativa_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativa_membros m
    where m.cooperativa_id = p_cooperativa_id and m.user_id = p_user and m.e_admin = true
  );
$$;

-- 1) Quem registou a cooperativa (pedido de registo confirmado em cooperativa_registos)
--    passa a administrador, se for membro. Requer normalizar_nome_cooperativa()
--    (migration_fundir_cooperativas.sql).
update cooperativa_membros m
set e_admin = true
from cooperativa_registos r
join cooperativas c on public.normalizar_nome_cooperativa(c.nome) = public.normalizar_nome_cooperativa(r.nome)
where r.estado = 'confirmado'
  and m.cooperativa_id = c.id
  and m.user_id = r.user_id;

-- 2) Cooperativas que já existiam e ainda não têm nenhum administrador: o membro
-- mais antigo passa a administrador. Esta parte é um palpite: cooperativas criadas
-- antes dos registos (ex.: a partir do nome escrito no perfil) não guardam quem as criou.
-- Se não quiseres este palpite, apaga este bloco: essas cooperativas ficam sem
-- administradores e a administração geral confirma os pedidos de entrada.
update cooperativa_membros m
set e_admin = true
from (
  select distinct on (cooperativa_id) cooperativa_id, user_id
  from cooperativa_membros
  order by cooperativa_id, criado_em, user_id
) primeiro
where m.cooperativa_id = primeiro.cooperativa_id
  and m.user_id = primeiro.user_id
  and not exists (
    select 1 from cooperativa_membros x
    where x.cooperativa_id = m.cooperativa_id and x.e_admin = true
  );

notify pgrst, 'reload schema';
