// Ordena as categorias do Mercado (já alfabéticas, vindas da BD),
// destacando as categorias "coringa": "Serviços" fica sempre logo a
// seguir às categorias normais, "2ª mão" a seguir a "Serviços", e
// "Outra" no último lugar.
export function ordenarCategorias<T extends { nome: string }>(categorias: T[]): T[] {
  function prioridade(nome: string): number {
    const nomeMin = nome.toLowerCase()
    if (nomeMin.startsWith('outr')) return 3
    if (nomeMin.startsWith('2ª mão') || nomeMin.startsWith('segunda mão') || nomeMin.startsWith('segunda-mão')) return 2
    if (nomeMin.startsWith('serviç') || nomeMin.startsWith('servic')) return 1
    return 0
  }
  return [...categorias].sort((a, b) => prioridade(a.nome) - prioridade(b.nome))
}

// Separa os produtos/serviços do Mercado em três "abas": artigos em
// segunda mão (segunda_mao = true, sempre publicados por consumidores),
// serviços de produtor (categoria "Serviços") e restantes produtos.
export type TipoProduto = 'produtos' | 'servicos' | 'segunda-mao'

export function obterTipoProduto(produto: {
  segunda_mao?: boolean
  categorias?: { nome: string }[]
}): TipoProduto {
  if (produto.segunda_mao) return 'segunda-mao'
  const temCategoriaServicos = (produto.categorias || []).some((c) =>
    c.nome.toLowerCase().startsWith('serviç') || c.nome.toLowerCase().startsWith('servic')
  )
  return temCategoriaServicos ? 'servicos' : 'produtos'
}
