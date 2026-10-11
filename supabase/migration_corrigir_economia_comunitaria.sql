-- ============================================================
-- Correção: "Não foi possível carregar a economia desta comunidade."
--
-- A função economia_comunitaria() só é verificada quando é chamada, por
-- isso, se alguma migração de que depende ainda não foi executada (ou se
-- a função nunca chegou a ser criada), a página da comunidade mostra
-- esse erro. Este ficheiro é seguro de executar mais de uma vez:
--   1) garante as colunas de que a função depende;
--   2) (re)cria categoria_ramo e a função economia_comunitaria
--      (conteúdo de migration_economia_comunitaria.sql, abaixo);
--   3) pede ao Supabase para recarregar o esquema da API.
-- Pré-requisitos (têm de existir): migration_comunidades.sql,
-- migration_cadeia_circular.sql e migration_jeira.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table if exists produtos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists boletos_servicos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists biblioteca_itens add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists materiais_circulares add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists jeira_projetos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists encomendas add column if not exists metodo_pagamento text check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao'));

-- ============================================================
-- Economia Comunitária — o que realmente aconteceu na comunidade.
--
-- 1) Atribui um "ramo" (alimentação, água, saúde, ...) a cada item,
--    através de uma tabela de mapeamento categoria -> ramo. Categorias
--    criadas livremente pelos utilizadores (ou ainda não mapeadas)
--    caem em "outro". O mapeamento é editável no editor SQL do
--    Supabase (ver exemplo no fim deste ficheiro).
-- 2) Cria a função economia_comunitaria(comunidade) que junta as
--    fontes e conta só o que foi CONCLUÍDO:
--      vendido       Mercado: encomenda concluída (não doação)
--      doado         Mercado / Roteiro: concluída com pagamento 'doacao'
--      prestado      Banco de Serviços: troca concluída
--      emprestado    Biblioteca de Coisas: empréstimo confirmado/devolvido
--      vendido       Roteiro: troca concluída (dinheiro/boletos)
--      transformado  Roteiro: publicação na etapa 'transformacao' ligada
--                    a um material de origem
--      ajudada       Ajudadas: projeto concluído
--    Um item conta para a comunidade se estiver partilhado com ela
--    (partilha_comunidades).
--
-- Porque é uma função e não uma consulta no cliente: encomendas,
-- empréstimos e trocas só são visíveis aos próprios participantes
-- (RLS). A função é SECURITY DEFINER, só responde a membros da
-- comunidade e devolve apenas totais — nunca linhas individuais.
--
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists categoria_ramo (
  origem text not null check (origem in ('mercado', 'servicos', 'biblioteca', 'roteiro')),
  categoria text not null, -- mercado: categorias.slug | servicos: categorias_servicos.valor | biblioteca: categorias_biblioteca.valor | roteiro: materiais_circulares.categoria
  ramo text not null check (ramo in (
    'alimentacao', 'agua', 'habitacao', 'saude', 'educacao',
    'energia', 'transporte', 'comunicacao', 'outro'
  )),
  primary key (origem, categoria)
);

alter table categoria_ramo enable row level security;

drop policy if exists "Mapeamento categoria-ramo é público para leitura" on categoria_ramo;
create policy "Mapeamento categoria-ramo é público para leitura"
  on categoria_ramo for select using (true);

-- Sem políticas de insert/update/delete: só se altera pelo editor SQL
-- (que ignora o RLS), ou seja, só quem administra a base de dados.

insert into categoria_ramo (origem, categoria, ramo) values
  -- Mercado (categorias.slug)
  ('mercado', 'fruta-legumes', 'alimentacao'),
  ('mercado', 'mel', 'alimentacao'),
  ('mercado', 'vinho-bebidas', 'alimentacao'),
  ('mercado', 'laticinios', 'alimentacao'),
  ('mercado', 'enchidos-carnes', 'alimentacao'),
  ('mercado', 'pao-docaria', 'alimentacao'),
  ('mercado', 'plantas-flores', 'alimentacao'),
  ('mercado', 'moveis-decoracao', 'habitacao'),
  ('mercado', 'eletrodomesticos', 'habitacao'),
  ('mercado', 'ferramentas-bricolage-2mao', 'habitacao'),
  ('mercado', 'eletronica-informatica-2mao', 'comunicacao'),
  ('mercado', 'livros-filmes-musica', 'educacao'),
  ('mercado', 'veiculos-acessorios', 'transporte'),
  ('mercado', 'limpeza', 'habitacao'),
  ('mercado', 'reparacoes-bricolage', 'habitacao'),
  ('mercado', 'explicacoes-aulas', 'educacao'),
  ('mercado', 'beleza-bem-estar', 'saude'),
  ('mercado', 'transportes-mudancas', 'transporte'),
  ('mercado', 'jardinagem-servicos', 'alimentacao'),
  ('mercado', 'cuidado-criancas-idosos', 'saude'),
  ('mercado', 'informatica-tecnologia', 'comunicacao'),
  ('mercado', 'eventos-catering', 'alimentacao'),
  -- Banco de Serviços (categorias_servicos.valor)
  ('servicos', 'criancas', 'saude'),
  ('servicos', 'idosos', 'saude'),
  ('servicos', 'aulas', 'educacao'),
  ('servicos', 'jardinagem', 'alimentacao'),
  ('servicos', 'informatica', 'comunicacao'),
  ('servicos', 'boleias', 'transporte'),
  -- Biblioteca de Coisas (categorias_biblioteca.valor)
  ('biblioteca', 'ferramentas', 'habitacao'),
  ('biblioteca', 'jardim', 'alimentacao'),
  ('biblioteca', 'cozinha', 'alimentacao'),
  ('biblioteca', 'eletronica', 'comunicacao'),
  ('biblioteca', 'casa-quarto', 'habitacao'),
  -- Roteiro de Materiais (materiais_circulares.categoria)
  ('roteiro', 'Madeira', 'habitacao'),
  ('roteiro', 'Metal', 'habitacao'),
  ('roteiro', 'Vidro', 'habitacao'),
  ('roteiro', 'Orgânico', 'alimentacao'),
  ('roteiro', 'Sementes', 'alimentacao'),
  ('roteiro', 'Eletrónica', 'comunicacao')
on conflict (origem, categoria) do nothing;

-- Tudo o que não está na tabela (Artesanato, Roupa, Desporto, categorias
-- criadas pelos utilizadores, ...) conta como 'outro' — ver coalesce abaixo.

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
  if not public.membro_de_comunidade(p_comunidade_id) then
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

-- ------------------------------------------------------------
-- Exemplo: mudar o ramo de uma categoria (editável a qualquer momento)
--   insert into categoria_ramo (origem, categoria, ramo)
--   values ('mercado', 'artesanato', 'educacao')
--   on conflict (origem, categoria) do update set ramo = excluded.ramo;
-- ------------------------------------------------------------

-- Faz a API do Supabase reconhecer a função e as colunas acabadas de criar.
notify pgrst, 'reload schema';
