-- ============================================================
-- O administrador da eCo.op (perfis.eh_admin) passa a poder ver a
-- Economia Cooperativa (diagrama e lista de atividades) de qualquer
-- cooperativa, mesmo sem ser membro. Os membros continuam a ver a da
-- sua cooperativa e as outras pessoas continuam sem acesso.
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase DEPOIS de migration_economia_cooperativa.sql.
-- ============================================================

create or replace function public.eh_admin_da_app()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and eh_admin = true);
$$;

revoke all on function public.eh_admin_da_app() from public;
grant execute on function public.eh_admin_da_app() to authenticated;

create or replace function public.economia_cooperativa(p_cooperativa_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_confirmado_da_cooperativa(p_cooperativa_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_cooperativa(uuid) from public;
grant execute on function public.economia_cooperativa(uuid) to authenticated;

create or replace function public.economia_cooperativa_atividades(p_cooperativa_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_confirmado_da_cooperativa(p_cooperativa_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.tipo, 'mercado'::text, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_cooperativa_atividades(uuid, text) from public;
grant execute on function public.economia_cooperativa_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';
