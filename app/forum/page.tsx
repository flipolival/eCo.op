import { createClient } from '@/lib/supabase-server'
import type { ForumTopico, ForumCategoria } from '@/lib/supabase'
import T from '@/components/T'
import { pesquisaCorresponde } from '@/lib/pesquisa'

export const dynamic = 'force-dynamic'

async function getCategorias(): Promise<ForumCategoria[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('forum_categorias').select('*').order('nome')
  const categorias = (data as ForumCategoria[]) || []
  return [...categorias].sort((a, b) => {
    const aEhGeral = a.nome.toLowerCase().startsWith('geral')
    const bEhGeral = b.nome.toLowerCase().startsWith('geral')
    if (aEhGeral && !bEhGeral) return 1
    if (!aEhGeral && bEhGeral) return -1
    return 0
  })
}

async function getTopicos(categoriaId?: string, pesquisa?: string, dataInicio?: string, dataFim?: string): Promise<ForumTopico[]> {
  const supabase = await createClient()
  let query = supabase
    .from('forum_topicos')
    .select('*, forum_categorias(*), forum_respostas(count)')

  if (categoriaId) {
    query = query.eq('categoria_id', categoriaId)
  }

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
    const perfisPorId = new Map((perfis || []).map((p: any) => [p.user_id, p]))
    topicos.forEach((t) => {
      t.perfis = perfisPorId.get(t.autor_id)
    })
  }

  return topicos
}

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; pesquisa?: string; data_inicio?: string; data_fim?: string }>
}) {
  const resolvedSearchParams = await searchParams
  const categoriaId = resolvedSearchParams.categoria || ''
  const pesquisa = resolvedSearchParams.pesquisa || ''
  const dataInicio = resolvedSearchParams.data_inicio || ''
  const dataFim = resolvedSearchParams.data_fim || ''

  const [categorias, topicos] = await Promise.all([
    getCategorias(),
    getTopicos(categoriaId, pesquisa, dataInicio, dataFim),
  ])

  return (
    <section className="forum-page">
      <div className="forum-header">
        <div>
          <h1><T k="forum.titulo" /></h1>
          <p>
            Espaço dedicado à partilha de experiências e conhecimentos. Também
            podes ajudar a melhorar a eCo.op deixando comentários e sugestões
            sobre a aplicação.
          </p>
        </div>
        <a className="btn btn-primary" href="/forum/novo">Criar tópico</a>
      </div>

      <form className="form" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '1rem' }}>
        <label style={{ flex: '2 1 260px' }}>
          <T k="forum.pesquisar" />
          <input
            type="text"
            name="pesquisa"
            defaultValue={pesquisa}
            placeholder="Ex: adubo, PDR, receita..."
          />
        </label>
        <label style={{ flex: '1 1 200px' }}>
          <T k="forum.categoria" />
          <select name="categoria" defaultValue={categoriaId}>
            <option value=""><T k="forum.todasCategorias" /></option>
            {categorias.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.nome}</option>
            ))}
          </select>
        </label>
        <div style={{ display: 'flex', gap: '1rem', flex: '1 1 340px' }}>
          <label style={{ flex: '1 1 160px' }}>
            <T k="forum.de" />
            <input type="date" name="data_inicio" defaultValue={dataInicio} />
          </label>
          <label style={{ flex: '1 1 160px' }}>
            <T k="forum.ate" />
            <input type="date" name="data_fim" defaultValue={dataFim} />
          </label>
        </div>
        <div className="botoes-acao-grupo">
          <button type="submit" className="btn btn-primary"><T k="forum.filtrar" /></button>
          {(categoriaId || pesquisa || dataInicio || dataFim) && (
            <a href="/forum" className="btn btn-secondary"><T k="forum.limparFiltros" /></a>
          )}
        </div>
      </form>

      <div className="forum-categorias" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        {categorias.map((cat) => (
          <a
            key={cat.id}
            href={`/forum?categoria=${cat.id}`}
            className="forum-categoria-badge"
            title={cat.descricao || ''}
            style={categoriaId === cat.id ? { fontWeight: 700, textDecoration: 'underline' } : undefined}
          >
            {cat.nome}
          </a>
        ))}
      </div>

      {topicos.length === 0 && (
        <div className="empty-state">
          <p style={{ margin: '0 0 1rem' }}>
            {categoriaId || pesquisa || dataInicio || dataFim
              ? <T k="forum.nenhumTopico" />
              : <T k="forum.aindaNaoHa" />}
          </p>
          <a href="/forum/novo" className="btn btn-primary"><T k="forum.criarTopico" /></a>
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
