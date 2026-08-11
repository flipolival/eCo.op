// Ordena as categorias do Mercado (já alfabéticas, vindas da BD),
// agrupando pelo "tipo" (produtos/serviços/2ª mão) quando disponível,
// com "Outra" sempre no último lugar. Mantém a heurística pelo nome
// como recurso, para categorias antigas sem "tipo" preenchido.
export function ordenarCategorias<T extends { nome: string; tipo?: string | null }>(categorias: T[]): T[] {
  function prioridade(c: T): number {
    const nomeMin = c.nome.toLowerCase()
    if (nomeMin.startsWith('outr')) return 3
    if (c.tipo === 'segunda-mao' || nomeMin.startsWith('2ª mão') || nomeMin.startsWith('segunda mão') || nomeMin.startsWith('segunda-mão')) return 2
    if (c.tipo === 'servicos' || nomeMin.startsWith('serviç') || nomeMin.startsWith('servic')) return 1
    return 0
  }
  return [...categorias].sort((a, b) => prioridade(a) - prioridade(b) || a.nome.localeCompare(b.nome))
}

// Separa os produtos/serviços do Mercado em três "abas": artigos em
// segunda mão (segunda_mao = true, sempre publicados por consumidores),
// serviços de produtor (categorias com tipo "servicos") e restantes
// produtos.
export type TipoProduto = 'produtos' | 'servicos' | 'segunda-mao'

// Mostra, para cada separador do Mercado (Produtos/Serviços/2ª mão), apenas
// as categorias com o "tipo" correspondente; "produtos" é o resto (inclui
// categorias antigas sem tipo definido). A categoria "Outra" é sempre
// mostrada em todos os separadores, como opção de recurso, e ordenada
// por último por ordenarCategorias.
export function filtrarCategoriasPorTipo<T extends { nome: string; tipo?: string | null }>(categorias: T[], tipo: TipoProduto): T[] {
  return categorias.filter((c) => {
    if (c.nome.toLowerCase().startsWith('outr')) return true
    return tipo === 'produtos' ? c.tipo !== 'servicos' && c.tipo !== 'segunda-mao' : c.tipo === tipo
  })
}

export function obterTipoProduto(produto: {
  segunda_mao?: boolean
  categorias?: { nome: string; tipo?: string | null }[]
}): TipoProduto {
  if (produto.segunda_mao) return 'segunda-mao'
  const temCategoriaServicos = (produto.categorias || []).some((c) =>
    c.tipo === 'servicos' || c.nome.toLowerCase().startsWith('serviç') || c.nome.toLowerCase().startsWith('servic')
  )
  return temCategoriaServicos ? 'servicos' : 'produtos'
}
