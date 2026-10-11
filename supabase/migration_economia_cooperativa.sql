-- ============================================================
-- Economia Cooperativa — o mesmo diagrama da Economia Comunitária
-- (ver migration_economia_comunitaria.sql), mas para uma cooperativa.
--
-- Conta só o que foi CONCLUÍDO e foi publicado por membros
-- confirmados da cooperativa (perfis.cooperativa_id +
-- cooperativa_confirmada = true):
--   vendido / doado  Mercado e Roteiro de Materiais
--   prestado         Banco de Serviços
--   emprestado       Biblioteca de Coisas
--   transformado     Roteiro de Materiais (etapa 'transformacao')
--   ajudada          Ajudadas concluídas
--
-- Como a função de comunidades, é SECURITY DEFINER, só responde a
-- membros confirmados da cooperativa e devolve apenas totais.
--
-- Pré-requisitos: migration_economia_comunitaria.sql (tabela
-- categoria_ramo) e migration_cooperativa_perfil_mensagens.sql
-- (função membro_confirmado_da_cooperativa).
-- Executar no editor SQL do Supabase.
-- ============================================================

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
  eventos as (
    -- Mercado: encomendas concluídas de produtos de membros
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
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and pr.user_id in (select user_id from membros)

    union all

    -- Banco de Serviços: trocas concluídas de serviços de membros
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'servicos' and m.categoria = s.categoria
      ), 'outro'),
      'prestado'
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.user_id in (select user_id from membros)

    union all

    -- Biblioteca de Coisas: empréstimos realizados de itens de membros
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'biblioteca' and m.categoria = i.categoria
      ), 'outro'),
      'emprestado'
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.user_id in (select user_id from membros)

    union all

    -- Roteiro de Materiais: trocas concluídas de materiais de membros
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.user_id in (select user_id from membros)

    union all

    -- Roteiro de Materiais: transformações de membros
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      'transformado'
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.user_id in (select user_id from membros)

    union all

    -- Ajudadas concluídas criadas por membros
    select j.ramo, 'ajudada'
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.criado_por in (select user_id from membros)
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_cooperativa(uuid) from public;
grant execute on function public.economia_cooperativa(uuid) to authenticated;

notify pgrst, 'reload schema';
