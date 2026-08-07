import { createClient } from '@/lib/supabase-server'
import type { Produto } from '@/lib/supabase'
import ProdutosGrid from '@/components/ProdutosGrid'
import T from '@/components/T'

export const dynamic = 'force-dynamic'

async function getProdutosDaCooperativa(nomeCooperativa: string): Promise<Produto[]> {
  const supabase = await createClient()

  // 1. Todos os utilizadores confirmados nesta cooperativa (comparação
  // sem distinguir maiúsculas/minúsculas, já que o nome vem do URL).
  const { data: membros } = await supabase
    .from('perfis')
    .select('user_id')
    .ilike('cooperativa_nome', nomeCooperativa)
    .eq('cooperativa_confirmada', true)

  const idsUtilizadores = (membros || []).map((m: any) => m.user_id)
  if (idsUtilizadores.length === 0) return []

  // 2. Os produtores correspondentes a esses utilizadores.
  const { data: produtores } = await supabase
    .from('produtores')
    .select('id')
    .in('user_id', idsUtilizadores)

  const idsProdutores = (produtores || []).map((p: any) => p.id)
  if (idsProdutores.length === 0) return []

  // 3. Os produtos ativos desses produtores.
  const { data, error } = await supabase
    .from('produtos')
    .select('*, produtores(*), produto_categorias(categorias(*))')
    .eq('ativo', true)
    .in('produtor_id', idsProdutores)
    .order('criado_em', { ascending: false })

  if (error) {
    console.error(error)
    return []
  }

  return (data || []).map((produto: any) => ({
    ...produto,
    categorias: (produto.produto_categorias || []).map((pc: any) => pc.categorias).filter(Boolean),
    produtores: produto.produtores ? { ...produto.produtores, cooperativa_nome: nomeCooperativa } : produto.produtores,
  })) as Produto[]
}

export default async function ProdutosCooperativaPage({ params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params
  const nomeCooperativa = decodeURIComponent(nome)
  const produtos = await getProdutosDaCooperativa(nomeCooperativa)

  return (
    <section className="produtos-page">
      <h1><T k="coop.rotulo" />: {nomeCooperativa}</h1>
      <a href="/produtos" className="btn btn-secondary" style={{ marginBottom: '1rem', display: 'inline-block' }}>
        <T k="mapa.voltar" />
      </a>

      {produtos.length === 0 ? (
        <p className="empty-state"><T k="coopprod.semProdutos" /></p>
      ) : (
        <ProdutosGrid produtos={produtos} temFiltros={false} />
      )}
    </section>
  )
}
