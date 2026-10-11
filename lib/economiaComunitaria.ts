import type { SupabaseClient } from '@supabase/supabase-js'
import { RAMOS_JEIRA } from '@/lib/jeira'

// Tipos de ação concluída contados no diagrama da Economia Comunitária.
// Cada um corresponde a uma fonte (ver supabase/migration_economia_comunitaria.sql):
//   vendido      -> Mercado e Roteiro de Materiais (pagamento em dinheiro/boletos)
//   doado        -> Mercado e Roteiro de Materiais (doação)
//   prestado     -> Banco de Serviços
//   emprestado   -> Biblioteca de Coisas
//   transformado -> Roteiro de Materiais (etapa de transformação)
//   ajudada      -> Ajudadas concluídas
export const TIPOS_ECONOMIA = [
  { valor: 'vendido', emoji: '🛒' },
  { valor: 'prestado', emoji: '🤝' },
  { valor: 'emprestado', emoji: '🔧' },
  { valor: 'doado', emoji: '🎁' },
  { valor: 'transformado', emoji: '♻️' },
  { valor: 'ajudada', emoji: '🌾' },
] as const

export type TipoEconomia = (typeof TIPOS_ECONOMIA)[number]['valor']

// ramo -> tipo -> total
export type EconomiaPorRamo = Record<string, Partial<Record<TipoEconomia, number>>>

const TIPOS_VALIDOS = new Set<string>(TIPOS_ECONOMIA.map((t) => t.valor))

export function totalDoRamo(dados: EconomiaPorRamo, ramo: string): number {
  return Object.values(dados[ramo] || {}).reduce((soma, n) => soma + (n || 0), 0)
}

export function totalGeral(dados: EconomiaPorRamo): number {
  return RAMOS_JEIRA.reduce((soma, r) => soma + totalDoRamo(dados, r.valor), 0)
}

// Pede à base de dados os totais concluídos da comunidade (função
// economia_comunitaria, que só responde a membros da comunidade).
export async function obterEconomiaComunitaria(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<{ dados: EconomiaPorRamo; erro?: string }> {
  const { data, error } = await supabase.rpc('economia_comunitaria', { p_comunidade_id: comunidadeId })
  if (error) {
    // Útil para perceber a causa real (função em falta, coluna em falta, ...) na consola do browser.
    console.error('[economia_comunitaria]', error.message, error.details || '', error.hint || '')
    return { dados: {}, erro: error.message }
  }

  const dados: EconomiaPorRamo = {}
  for (const r of RAMOS_JEIRA) dados[r.valor] = {}

  for (const linha of (data as { ramo: string; tipo: string; total: number | string }[]) || []) {
    if (!TIPOS_VALIDOS.has(linha.tipo)) continue
    // Um ramo desconhecido (por exemplo, acrescentado na BD mas ainda não na app) conta como 'outro'.
    const ramo = dados[linha.ramo] ? linha.ramo : 'outro'
    const tipo = linha.tipo as TipoEconomia
    // O PostgREST devolve bigint como número (ou texto, consoante a versão): normaliza.
    dados[ramo][tipo] = (dados[ramo][tipo] || 0) + Number(linha.total)
  }
  return { dados }
}
