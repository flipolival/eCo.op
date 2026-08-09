import { createClient } from '@/lib/supabase-server'
import type { Produto, ForumCategoria, MaterialCircular, ItemBiblioteca, ServicoBoleto } from '@/lib/supabase'
import BotaoAdicionarProduto from '@/components/BotaoAdicionarProduto'
import BotaoMeuPainel from '@/components/BotaoMeuPainel'
import FiltroPrecoNegocio from '@/components/FiltroPrecoNegocio'
import T from '@/components/T'
import PesquisaProdutos from '@/components/PesquisaProdutos'
import FiltroRegiaoProdutos from '@/components/FiltroRegiaoProdutos'
import GrelhaMateriaisRoteiro from '@/components/GrelhaMateriaisRoteiro'
import GrelhaItensBiblioteca from '@/components/GrelhaItensBiblioteca'
import GrelhaServicosBanco from '@/components/GrelhaServicosBanco'
import { pesquisaCorresponde } from '@/lib/pesquisa'

// Garante que esta página vai sempre buscar dados atuais ao Supabase,
// em vez de mostrar uma versão em cache/desatualizada.
export const dynamic = 'force-dynamic'

// Esta página corre no servidor. Em produção, troca para o cliente
// com service role ou usa Server Components com @supabase/ssr no servidor.
async function getProdutos(categoriaId?: string, localidade?: string, pesquisa?: string, precoMax?: string): Promise<Produto[]> {
  const supabase = await createClient()

  // Quando há filtro de categoria, vai primeiro buscar os ids dos produtos
  // associados a essa categoria na tabela de relação produto_categorias
  // (um produto pode ter várias categorias).
  let idsComCategoria: string[] | null = null
  if (categoriaId) {
    const { data: relacoes } = await supabase
      .from('produto_categorias')
      .select('produto_id')
      .eq('categoria_id', categoriaId)
    idsComCategoria = (relacoes || []).map((r: any) => r.produto_id)
    if (idsComCategoria.length === 0) return []
  }

  let query = supabase
    .from('produtos')
    .select('*, produtores(*), produto_categorias(categorias(*))')
    .eq('ativo', true)

  if (idsComCategoria) {
    query = query.in('id', idsComCategoria)
  }

  // Filtro de preço máx. — visível para todos os utilizadores na interface.
  if (precoMax) {
    const valor = parseFloat(precoMax)
    if (!isNaN(valor)) query = query.lte('preco', valor)
  }


  const { data, error } = await query.order('criado_em', { ascending: false })

  if (error) {
    console.error(error)
    return []
  }

  let produtos = (data as unknown as Produto[]) || []

  // Achata a relação produto_categorias -> categorias para facilitar o uso na UI
  produtos = produtos.map((p: any) => ({
    ...p,
    categorias: (p.produto_categorias || []).map((pc: any) => pc.categorias).filter(Boolean),
  }))

  // Pesquisa por palavra-chave no título ou na descrição do produto,
  // aplicada em JavaScript (em vez de ilike na base de dados) para
  // tolerar plural/singular, masculino/feminino e pequenos erros de escrita.
  if (pesquisa) {
    produtos = produtos.filter((p) => pesquisaCorresponde(pesquisa, [p.titulo, p.descricao]))
  }

  // Filtro de localidade é aplicado aqui porque está numa tabela relacionada
  // (produtores), e faz-se uma comparação parcial e sem distinguir maiúsculas/minúsculas.
  if (localidade) {
    const termo = localidade.toLowerCase()
    produtos = produtos.filter((p) =>
      p.produtores?.localidade?.toLowerCase().includes(termo)
    )
  }

  // Anexa o nome da cooperativa confirmada de cada produtor (se tiver), e
  // o perfil de quem vende diretamente um artigo em segunda mão (sem
  // produtor associado), para mostrar nos cartões quem publicou.
  const idsUtilizadores = [
    ...new Set([
      ...produtos.map((p) => p.produtores?.user_id).filter(Boolean),
      ...produtos.map((p) => p.user_id).filter(Boolean),
    ]),
  ] as string[]
  if (idsUtilizadores.length > 0) {
    const { data: perfis } = await supabase
      .from('perfis')
      .select('user_id, nome_exibicao, foto_url, localidade, cooperativa_nome, cooperativa_confirmada')
      .in('user_id', idsUtilizadores)
    const mapaPerfis = new Map((perfis || []).map((p: any) => [p.user_id, p]))
    produtos = produtos.map((p) => ({
      ...p,
      produtores: p.produtores
        ? {
            ...p.produtores,
            cooperativa_nome: mapaPerfis.get(p.produtores.user_id)?.cooperativa_confirmada
              ? mapaPerfis.get(p.produtores.user_id)?.cooperativa_nome
              : null,
          }
        : p.produtores,
      perfis: p.user_id ? mapaPerfis.get(p.user_id) : undefined,
    }))
  }

  return produtos
}

async function getCategorias(): Promise<ForumCategoria[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('categorias').select('*').order('nome')
  const categorias = (data as unknown as ForumCategoria[]) || []
  return [...categorias].sort((a, b) => {
    const aEhOutros = a.nome.toLowerCase().startsWith('outro')
    const bEhOutros = b.nome.toLowerCase().startsWith('outro')
    if (aEhOutros && !bEhOutros) return 1
    if (!aEhOutros && bEhOutros) return -1
    return 0
  })
}

// Materiais do Roteiro de Materiais relacionados com a pesquisa do Mercado
// (ou, sem pesquisa, os mais recentes). Consulta a tabela materiais_circulares
// diretamente — sem misturar dados nem regras com a tabela de produtos, só
// mostra os dois lado a lado na interface.
async function getMateriaisRelacionados(pesquisa?: string): Promise<MaterialCircular[]> {
  const supabase = await createClient()
  const query = supabase
    .from('materiais_circulares')
    .select('*')
    .eq('ativo', true)
    .order('criado_em', { ascending: false })
    .limit(pesquisa ? 200 : 24)

  const { data, error } = await query
  if (error) {
    console.error(error)
    return []
  }
  let materiais = (data as unknown as MaterialCircular[]) || []
  // Filtro em JavaScript (em vez de ilike na base de dados) para tolerar
  // plural/singular, masculino/feminino e pequenos erros de escrita.
  if (pesquisa) {
    materiais = materiais.filter((m) => pesquisaCorresponde(pesquisa, [m.titulo, m.descricao])).slice(0, 24)
  }
  return materiais
}

// Itens da Biblioteca de Coisas relacionados com a pesquisa do Mercado (ou,
// sem pesquisa, os mais recentes) — mesma lógica que os materiais do Roteiro.
async function getItensBibliotecaRelacionados(pesquisa?: string): Promise<ItemBiblioteca[]> {
  const supabase = await createClient()
  const query = supabase
    .from('biblioteca_itens')
    .select('*')
    .eq('disponivel', true)
    .order('criado_em', { ascending: false })
    .limit(pesquisa ? 200 : 24)

  const { data, error } = await query
  if (error) {
    console.error(error)
    return []
  }
  let itens = (data as unknown as ItemBiblioteca[]) || []
  if (pesquisa) {
    itens = itens.filter((i) => pesquisaCorresponde(pesquisa, [i.titulo, i.descricao])).slice(0, 24)
  }
  return itens
}

// Serviços do Banco de Serviços relacionados com a pesquisa do Mercado (ou,
// sem pesquisa, os mais recentes) — mesma lógica que os materiais do Roteiro.
async function getServicosBancoRelacionados(pesquisa?: string): Promise<ServicoBoleto[]> {
  const supabase = await createClient()
  const query = supabase
    .from('boletos_servicos')
    .select('*')
    .eq('ativo', true)
    .order('criado_em', { ascending: false })
    .limit(pesquisa ? 200 : 24)

  const { data, error } = await query
  if (error) {
    console.error(error)
    return []
  }
  let servicos = (data as unknown as ServicoBoleto[]) || []
  if (pesquisa) {
    servicos = servicos.filter((s) => pesquisaCorresponde(pesquisa, [s.titulo, s.descricao])).slice(0, 24)
  }
  return servicos
}

export default async function ProdutosPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; localidade?: string; pesquisa?: string; preco_max?: string }>
}) {
  const resolvedSearchParams = await searchParams
  const categoriaId = resolvedSearchParams.categoria || ''
  const localidade = resolvedSearchParams.localidade || ''
  const pesquisa = resolvedSearchParams.pesquisa || ''
  const precoMax = resolvedSearchParams.preco_max || ''

  const [produtos, categorias, materiaisRelacionados, itensBibliotecaRelacionados, servicosBancoRelacionados] = await Promise.all([
    getProdutos(categoriaId, localidade, pesquisa, precoMax),
    getCategorias(),
    getMateriaisRelacionados(pesquisa),
    getItensBibliotecaRelacionados(pesquisa),
    getServicosBancoRelacionados(pesquisa),
  ])

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <h1><T k="produtos.titulo" /></h1>
      </div>

      <div className="form-row">
        <div className="produtos-botoes-topo" style={{ gridColumn: 'span 2', marginLeft: 0 }}>
          <BotaoAdicionarProduto />
          <div className="produtos-botoes-secundarios">
            <BotaoMeuPainel />
            <a
              href="/produtos/pedidos"
              className="btn btn-secondary"
              style={{ borderColor: 'var(--terra)', color: 'var(--terra)' }}
            >
              <T k="qp.pedidos" />
            </a>
          </div>
        </div>
      </div>

      <form className="form" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '1rem' }}>
        <PesquisaProdutos valorInicial={pesquisa} />
        <label style={{ flex: '1 1 200px' }}>
          <T k="produtos.categoria" />
          <select name="categoria" defaultValue={categoriaId}>
            <option value=""><T k="produtos.todasCategorias" /></option>
            {categorias.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.nome}</option>
            ))}
          </select>
        </label>
        <label style={{ flex: '1 1 200px' }}>
          <T k="produtos.localidade" />
          <input
            type="text"
            name="localidade"
            defaultValue={localidade}
            placeholder="Ex: Braga, Sintra..."
          />
        </label>
        <FiltroPrecoNegocio precoMax={precoMax} />
        <button type="submit" className="btn btn-primary"><T k="produtos.filtrar" /></button>
        {(categoriaId || localidade || pesquisa || precoMax) && (
          <a href="/produtos" className="btn btn-secondary"><T k="produtos.limparFiltros" /></a>
        )}
      </form>

      <FiltroRegiaoProdutos
        produtos={produtos}
        temFiltros={!!(categoriaId || localidade || pesquisa || precoMax)}
        termoPesquisa={pesquisa}
      />

      {materiaisRelacionados.length > 0 && (
        <div className="produtor-box" style={{ margin: '2rem 0 0' }}>
          <p style={{ margin: '0 0 1rem', fontWeight: 600 }}>
            {pesquisa
              ? <>🔄 Também encontrámos no <span style={{ color: 'var(--verde-oliva)' }}>Roteiro de Materiais</span> para &ldquo;{pesquisa}&rdquo;</>
              : <>🔄 Também no <span style={{ color: 'var(--verde-oliva)' }}>Roteiro de Materiais</span></>}
          </p>
          <GrelhaMateriaisRoteiro materiais={materiaisRelacionados.slice(0, 3)} />
          <a href="/cadeia-circular" style={{ display: 'inline-block', marginTop: '0.75rem' }}>Ver tudo no Roteiro de Materiais →</a>
        </div>
      )}

      {itensBibliotecaRelacionados.length > 0 && (
        <div className="produtor-box" style={{ margin: '2rem 0 0' }}>
          <p style={{ margin: '0 0 1rem', fontWeight: 600 }}>
            {pesquisa
              ? <>🔄 Também encontrámos na <span style={{ color: 'var(--verde-oliva)' }}>Biblioteca de Coisas</span> para &ldquo;{pesquisa}&rdquo;</>
              : <>🔄 Também na <span style={{ color: 'var(--verde-oliva)' }}>Biblioteca de Coisas</span></>}
          </p>
          <GrelhaItensBiblioteca itens={itensBibliotecaRelacionados.slice(0, 3)} />
          <a href="/biblioteca" style={{ display: 'inline-block', marginTop: '0.75rem' }}>Ver tudo na Biblioteca de Coisas →</a>
        </div>
      )}

      {servicosBancoRelacionados.length > 0 && (
        <div className="produtor-box" style={{ margin: '2rem 0 0' }}>
          <p style={{ margin: '0 0 1rem', fontWeight: 600 }}>
            {pesquisa
              ? <>🔄 Também encontrámos no <span style={{ color: 'var(--verde-oliva)' }}>Banco de Serviços</span> para &ldquo;{pesquisa}&rdquo;</>
              : <>🔄 Também no <span style={{ color: 'var(--verde-oliva)' }}>Banco de Serviços</span></>}
          </p>
          <GrelhaServicosBanco servicos={servicosBancoRelacionados.slice(0, 3)} />
          <a href="/banco-servicos" style={{ display: 'inline-block', marginTop: '0.75rem' }}>Ver tudo no Banco de Serviços →</a>
        </div>
      )}
    </section>
  )
}
