// Ordena as categorias do Mercado (já alfabéticas, vindas da BD),
// destacando as duas categorias "coringa": "Serviços" fica sempre
// no penúltimo lugar, e "Outra" no último.
export function ordenarCategorias<T extends { nome: string }>(categorias: T[]): T[] {
  function prioridade(nome: string): number {
    const nomeMin = nome.toLowerCase()
    if (nomeMin.startsWith('outr')) return 2
    if (nomeMin.startsWith('serviç') || nomeMin.startsWith('servic')) return 1
    return 0
  }
  return [...categorias].sort((a, b) => prioridade(a.nome) - prioridade(b.nome))
}
