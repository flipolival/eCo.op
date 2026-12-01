import { createClient } from '@/lib/supabase-server'
import AvisoFiltroComunidade from '@/components/AvisoFiltroComunidade'
import FiltroExclusivo from '@/components/FiltroExclusivo'
import type { ForumTopico, ForumCategoria } from '@/lib/supabase'
import T from '@/components/T'
import FiltroForum from '@/components/FiltroForum'
import { pesquisaCorresponde } from '@/lib/pesquisa'
import Link from 'next/link'
import { indexarPorUserId } from '@/lib/relacoes'
import { categoriaForumVisivel } from '@/lib/forumCategorias'

export const dynamic = 'force-dynamic'

async function getCategorias(): Promise<ForumCategoria[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('forum_categorias').select('*').order('nome')
  const categorias = ((data as ForumCategoria[]) || []).filter(categoriaForumVisivel)
  return [...categorias].sort((a, b) => {
    const aEhGeral = a.nome.toLowerCase().startsWith('geral')
    const bEhGeral = b.nome.toLowerCase().startsWith('geral')
    if (aEhGeral && !bEhGeral) return 1
    if (!aEhGeral && bEhGeral) return -1
    return 0
  })
}

async function getTopicos(categoriaId?: string, pesquisa?: string, dataInicio?: string, dataFim?: string, comunidadeId?: string, cooperativaId?: string): Promise<ForumTopico[]> {
  const supabase = await createClient()
  let query = supabase
    .from('forum_topicos')
    .select('*, forum_categorias(*), forum_respostas(count)')

  if (categoriaId) {
    query = query.eq('categoria_id', categoriaId)
  }

  // Fórum público: sem tópicos exclusivos de comunidades. Com ?comunidade=<id>: só os dessa comunidade.
  // Com ?cooperativa=<id>: só os dessa cooperativa. O fórum público não mostra tópicos exclusivos de cooperativas.
  query = comunidadeId
    ? query.eq('comunidade_id', comunidadeId)
    : cooperativaId
      ? query.eq('cooperativa_id', cooperativaId)
      : query.is('comunidade_id', null).is('cooperativa_id', null)

  // Filtro por intervalo de datas de criação do tópico.
  // dataFim é ajustado para incluir o dia inteiro (até às 23:59:59).
  if (dataInicio) {
    query = query.gte('criado_em', `${dataInicio}T00:00:00`)
  }
  if (dataFim) {
    query = query.lte('criado_em', `${dataFim}T23:59:59`)
  }

  const { data, error } = await query
    .order('fixado', { ascending: false })
    .order('criado_em', { ascending: false })

  if (error) {
    console.error(error)
    return []
  }

  let topicos = (data as unknown as ForumTopico[]) || []

  // Pesquisa por palavra-chave no título ou no conteúdo do tópico, aplicada
  // em JavaScript (em vez de ilike na base de dados) para tolerar
  // plural/singular, masculino/feminino e pequenos erros de escrita.
  if (pesquisa) {
    topicos = topicos.filter((t) => pesquisaCorresponde(pesquisa, [t.titulo, t.conteudo]))
  }

  // Vai buscar os perfis (nomes de exibição) separadamente, já que não há
  // uma foreign key direta entre forum_topicos e perfis.
  const autorIds = [...new Set(topicos.map((t) => t.autor_id))]
  if (autorIds.length > 0) {
    const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', autorIds)
    const perfisPorId = indexarPorUserId(perfis)
    topicos.forEach((t) => {
      t.perfis = perfisPorId.get(t.autor_id)
    })
  }

  return topicos
}

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; pesquisa?: string; data_inicio?: string; data_fim?: string; comunidade?: string; cooperativa?: string }>
}) {
  const resolvedSearchParams = await searchParams
  const categoriaId = resolvedSearchParams.categoria || ''
  const pesquisa = resolvedSearchParams.pesquisa || ''
  const dataInicio = resolvedSearchParams.data_inicio || ''
  const dataFim = resolvedSearchParams.data_fim || ''
  const comunidade = resolvedSearchParams.comunidade || ''
  const cooperativa = resolvedSearchParams.cooperativa || ''

  const [categorias, topicos] = await Promise.all([
    getCategorias(),
    getTopicos(categoriaId, pesquisa, dataInicio, dataFim, comunidade || undefined, cooperativa || undefined),
  ])

  return (
    <section className="forum-page">
      <AvisoFiltroComunidade />
      <div className="forum-header">
        <div>
          <h1><T k="forum.titulo" /></h1>
          <p><T k="forum.descricao" /></p>
        </div>
        <Link className="btn btn-primary" href={comunidade ? `/forum/novo?comunidade=${comunidade}` : cooperativa ? `/forum/novo?cooperativa=${cooperativa}` : '/forum/novo'}><T k="forum.criarTopicoCurto" /></Link>
      </div>

      <FiltroForum
        categorias={categorias}
        categoriaId={categoriaId}
        pesquisa={pesquisa}
        dataInicio={dataInicio}
        dataFim={dataFim}
      />

      {topicos.length === 0 && (
        <div className="empty-state">
          <p style={{ margin: '0 0 1rem' }}>
            {categoriaId || pesquisa || dataInicio || dataFim
              ? <T k="forum.nenhumTopico" />
              : <T k="forum.aindaNaoHa" />}
          </p>
          <Link href={comunidade ? `/forum/novo?comunidade=${comunidade}` : cooperativa ? `/forum/novo?cooperativa=${cooperativa}` : '/forum/novo'} className="btn btn-primary"><T k="forum.criarTopico" /></Link>
        </div>
      )}

      <ul className="forum-lista-topicos">
        {topicos.map((topico) => (
          <li key={topico.id}>
            <a href={`/forum/${topico.id}`} className="forum-topico-link">
              <div className="forum-topico-titulo">
                {topico.fixado && <span className="forum-fixado"><T k="forum.fixado" /></span>}
                {topico.titulo}
              </div>
              <div className="forum-topico-meta">
                <span className="forum-topico-categoria">
                  {topico.forum_categorias?.nome || <T k="forum.geral" />}
                </span>
                <span>{topico.forum_respostas?.[0]?.count ?? 0} <T k="forum.respostas" /></span>
              </div>
            </a>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
              <T k="forum.por" /> <a href={`/utilizadores/${topico.autor_id}`}>{topico.perfis?.nome_exibicao || <T k="forum.utilizador" />}</a>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
