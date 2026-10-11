-- ============================================================
-- Economia Comunitária — lista de atividades concretas de um ramo.
--
-- Cada função devolve uma linha por ação concluída do ramo pedido:
-- tipo, origem, item, título, data e o membro que publicou o item
-- (autor_id / autor_nome). Nunca devolve quem comprou, pediu ou
-- recebeu, apenas dados da própria publicação.
--
-- Usa exatamente as mesmas regras de economia_comunitaria() e
-- economia_cooperativa(), por isso a lista bate sempre certo com os
-- números dos diagramas. Seguro de executar mais de uma vez (apaga
-- a versão anterior, que não devolvia o autor).
--
-- Pré-requisitos: migration_economia_comunitaria.sql e
-- migration_economia_cooperativa.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop function if exists public.economia_comunitaria_atividades(uuid, text);
drop function if exists public.economia_cooperativa_atividades(uuid, text);

-- ---------- Comunidade ----------
create or replace function public.economia_comunitaria_atividades(p_comunidade_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.membro_de_comunidade(p_comunidade_id) then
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

-- ---------- Cooperativa ----------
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
  eventos as (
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
      and pr.user_id in (select user_id from membros)

    union all

    -- Banco de Serviços: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'servicos' and m.categoria = s.categoria), 'outro'),
      'prestado', 'servicos', s.id, s.titulo, bt.atualizado_em, s.user_id
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.user_id in (select user_id from membros)

    union all

    -- Biblioteca de Coisas: empréstimos realizados
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'biblioteca' and m.categoria = i.categoria), 'outro'),
      'emprestado', 'biblioteca', i.id, i.titulo, be.atualizado_em, i.user_id
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.user_id in (select user_id from membros)

    union all

    -- Roteiro de Materiais: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end,
      'roteiro', mc.id, mc.titulo, tc.atualizado_em, mc.user_id
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.user_id in (select user_id from membros)

    union all

    -- Roteiro de Materiais: transformações
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      'transformado', 'roteiro', mc.id, mc.titulo, mc.criado_em, mc.user_id
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.user_id in (select user_id from membros)

    union all

    -- Ajudadas concluídas
    select j.ramo, 'ajudada', 'jeira', j.id, j.titulo, j.criado_em, j.criado_por
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.criado_por in (select user_id from membros)
  )
  select ev.tipo, ev.origem, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_cooperativa_atividades(uuid, text) from public;
grant execute on function public.economia_cooperativa_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';
