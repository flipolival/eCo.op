// Filtro "exclusivo da comunidade": quando uma lista (Banco de Serviços,
// Biblioteca de Coisas, Roteiro de Materiais, Mercado, Ajudadas, Fórum) é
// aberta com ?comunidade=<id>, mostra apenas o que foi partilhado com essa
// comunidade e NÃO com o mundo (partilha_mundo = false).

/** Lê o id da comunidade do endereço (?comunidade=...). Só no cliente. */
export function comunidadeDaUrl(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('comunidade')
}

/** Restringe uma consulta do Supabase ao que é exclusivo da comunidade indicada. */
export function soDaComunidade<Q>(query: Q, comunidadeId?: string | null): Q {
  if (!comunidadeId) return query
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- o construtor de consultas do Supabase tem tipos genéricos complexos
  return (query as any).contains('partilha_comunidades', [comunidadeId]).eq('partilha_mundo', false) as Q
}
