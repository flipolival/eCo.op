-- ============================================================
-- Economia Cooperativa — o mesmo tipo de diagrama da Economia
-- Comunitária (ver migration_economia_comunitaria.sql), mas para
-- uma cooperativa, e só com o MERCADO.
--
-- Ao contrário das comunidades, na cooperativa só contam as
-- encomendas concluídas de publicações de membros confirmados da
-- cooperativa (perfis.cooperativa_id + cooperativa_confirmada = true),
-- divididas em:
--   produto   categorias do separador "Produtos"
--   servico   categorias do separador "Serviços"
-- A 2ª mão não conta. Banco de Serviços, Biblioteca, Roteiro de
-- Materiais e Ajudadas também não contam para a cooperativa.
-- (Doações do Mercado contam, como encomendas concluídas.)
--
-- Inclui:
--   economia_cooperativa(coop)                 -> totais (ramo, tipo, total)
--   economia_cooperativa_atividades(coop, ramo) -> lista de atividades
--     de um ramo, com o membro que publicou (autor) e a data.
--
-- SECURITY DEFINER; só respondem a membros confirmados da cooperativa
-- e nunca devolvem quem comprou. Seguro de executar mais de uma vez.
--
-- Pré-requisitos: migration_economia_comunitaria.sql (categoria_ramo),
-- migration_categorias_mercado_tipo.sql (categorias.tipo),
-- migration_produtos_segunda_mao.sql (produtos.segunda_mao) e
-- migration_cooperativa_perfil_mensagens.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop function if exists public.economia_cooperativa_atividades(uuid, text);

create or replace function public.economia_cooperativa(p_cooperativa_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    return;
  end if;

  return query
  with membros as (
    select pf.user_id
    from perfis pf
    where pf.cooperativa_id = p_cooperativa_id
      and pf.cooperativa_confirmada = true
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
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    return;
  end if;

  return query
  with membros as (
    select pf.user_id
    from perfis pf
    where pf.cooperativa_id = p_cooperativa_id
      and pf.cooperativa_confirmada = true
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
