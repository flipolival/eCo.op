-- ============================================================
-- O administrador geral da eCo.op (perfis.eh_admin) passa a poder VER
-- qualquer comunidade (dados, membros e Economia Comunitária), mesmo
-- sem ser membro, para poder destituir administradores e remover
-- membros (feito por rotas /api/comunidade/... com permissões de serviço).
-- Só leitura: não vê as mensagens do grupo nem as publicações partilhadas.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- depois de migration_corrigir_economia_comunitaria.sql e
-- migration_economia_atividades_ramo.sql.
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

drop policy if exists "Administrador geral vê as comunidades" on comunidades;
create policy "Administrador geral vê as comunidades"
  on comunidades for select
  using (public.eh_admin_da_app());

drop policy if exists "Administrador geral vê os membros das comunidades" on comunidade_membros;
create policy "Administrador geral vê os membros das comunidades"
  on comunidade_membros for select
  using (public.eh_admin_da_app());

create or replace function public.economia_comunitaria(p_comunidade_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  -- Só membros da comunidade veem os totais.
  if not (public.membro_de_comunidade(p_comunidade_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas (o comprador confirmou a receção)
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo
    from encomendas e
    join produtos p on p.id = e.produto_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'servicos' and m.categoria = s.categoria
      ), 'outro'),
      'prestado'
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos efetivamente realizados
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'biblioteca' and m.categoria = i.categoria
      ), 'outro'),
      'emprestado'
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas (doadas ou vendidas)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações (material novo ligado ao de origem)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      'transformado'
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas (já têm ramo)
    select j.ramo, 'ajudada'
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_comunitaria(uuid) from public;
grant execute on function public.economia_comunitaria(uuid) to authenticated;

create or replace function public.economia_comunitaria_atividades(p_comunidade_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_de_comunidade(p_comunidade_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo,
      'mercado'::text as origem,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'servicos' and m.categoria = s.categoria), 'outro'),
      'prestado', 'servicos', s.id, s.titulo, bt.atualizado_em, s.user_id
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos realizados
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'biblioteca' and m.categoria = i.categoria), 'outro'),
      'emprestado', 'biblioteca', i.id, i.titulo, be.atualizado_em, i.user_id
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end,
      'roteiro', mc.id, mc.titulo, tc.atualizado_em, mc.user_id
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      'transformado', 'roteiro', mc.id, mc.titulo, mc.criado_em, mc.user_id
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas
    select j.ramo, 'ajudada', 'jeira', j.id, j.titulo, j.criado_em, j.criado_por
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.tipo, ev.origem, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_comunitaria_atividades(uuid, text) from public;
grant execute on function public.economia_comunitaria_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';
