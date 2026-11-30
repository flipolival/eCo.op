// Filtro "exclusivo da comunidade": quando uma lista (Banco de Serviços,
// Biblioteca de Coisas, Roteiro de Materiais, Mercado, Ajudadas, Fórum) é
// aberta com ?comunidade=<id>, mostra apenas o que foi partilhado com essa
// comunidade e NÃO com o mundo (partilha_mundo = false).

import type { SupabaseClient } from '@supabase/supabase-js'

// O construtor de consultas do Supabase tem tipos genéricos muito complexos;
// só precisamos destes três métos, que devolvem a própria consulta.
interface ConsultaFiltravel {
  contains(coluna: string, valor: unknown): ConsultaFiltravel
  eq(coluna: string, valor: unknown): ConsultaFiltravel
  in(coluna: string, valores: unknown[]): ConsultaFiltravel
}

/** Lê o id da comunidade do endereço (?comunidade=...). Só no cliente. */
export function comunidadeDaUrl(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('comunidade')
}

/** Restringe uma consulta do Supabase ao que é exclusivo da comunidade indicada. */
export function soDaComunidade<Q>(query: Q, comunidadeId?: string | null): Q {
  if (!comunidadeId) return query
  return (query as unknown as ConsultaFiltravel).contains('partilha_comunidades', [comunidadeId]).eq('partilha_mundo', false) as unknown as Q
}

// --- Filtro "exclusivo da cooperativa" (?cooperativa=<id>) ---------------
// Os itens não guardam a cooperativa: guardam visivel_apenas_cooperativa e o
// autor. Logo, o exclusivo de uma cooperativa é o que tem
// visivel_apenas_cooperativa = true e foi publicado por um dos seus membros.

/** Lê o id da cooperativa do endereço (?cooperativa=...). Só no cliente. */
export function cooperativaDaUrl(): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('cooperativa')
}

/** Ids dos membros (confirmados) de uma cooperativa. */
export async function membrosDaCooperativa(
  supabase: SupabaseClient,
  cooperativaId: string
): Promise<string[]> {
  const { data } = await supabase.from('cooperativa_membros').select('user_id').eq('cooperativa_id', cooperativaId)
  return ((data as { user_id: string }[]) || []).map((m) => m.user_id)
}

/**
 * Restringe uma consulta ao que é exclusivo da cooperativa: só para membros e
 * publicado por um deles. `membros` null = sem filtro. `colunaAutor` é a
 * coluna com o autor (user_id na maioria das tabelas, criado_por nas Ajudadas).
 */
export function soDaCooperativa<Q>(query: Q, membros: string[] | null, colunaAutor = 'user_id'): Q {
  if (!membros) return query
  return (query as unknown as ConsultaFiltravel).eq('visivel_apenas_cooperativa', true).in(colunaAutor, membros) as unknown as Q
}
