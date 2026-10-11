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
//   produto / servico -> só cooperativas: Mercado, encomendas concluídas
//                        (migration_economia_cooperativa.sql)
export const TIPOS_ECONOMIA = [
  { valor: 'vendido', emoji: '🛒' },
  { valor: 'prestado', emoji: '🤝' },
  { valor: 'emprestado', emoji: '🔧' },
  { valor: 'doado', emoji: '🎁' },
  { valor: 'transformado', emoji: '♻️' },
  { valor: 'ajudada', emoji: '🌾' },
  // Só nas cooperativas (apenas Mercado, sem 2ª mão): encomendas concluídas de produtos e de serviços.
  { valor: 'produto', emoji: '🧺' },
  { valor: 'servico', emoji: '🛠️' },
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

// Converte as linhas devolvidas pelas funções SQL (ramo, tipo, total) no formato do diagrama.
function agruparEconomia(
  linhas: { ramo: string; tipo: string; total: number | string }[]
): EconomiaPorRamo {
  const dados: EconomiaPorRamo = {}
  for (const r of RAMOS_JEIRA) dados[r.valor] = {}

  for (const linha of linhas) {
    if (!TIPOS_VALIDOS.has(linha.tipo)) continue
    // Um ramo desconhecido (por exemplo, acrescentado na BD mas ainda não na app) conta como 'outro'.
    const ramo = dados[linha.ramo] ? linha.ramo : 'outro'
    const tipo = linha.tipo as TipoEconomia
    // O PostgREST devolve bigint como número (ou texto, consoante a versão): normaliza.
    dados[ramo][tipo] = (dados[ramo][tipo] || 0) + Number(linha.total)
  }
  return dados
}

async function chamarEconomia(
  supabase: SupabaseClient,
  funcao: 'economia_comunitaria' | 'economia_cooperativa',
  argumentos: Record<string, string>
): Promise<{ dados: EconomiaPorRamo; erro?: string }> {
  const { data, error } = await supabase.rpc(funcao, argumentos)
  if (error) {
    // Útil para perceber a causa real (função em falta, coluna em falta, ...) na consola.
    console.error(`[${funcao}]`, error.message, error.details || '', error.hint || '')
    return { dados: {}, erro: error.message }
  }
  return { dados: agruparEconomia((data as { ramo: string; tipo: string; total: number | string }[]) || []) }
}

// Totais concluídos da comunidade (função economia_comunitaria, que só responde a membros da comunidade).
export async function obterEconomiaComunitaria(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<{ dados: EconomiaPorRamo; erro?: string }> {
  return chamarEconomia(supabase, 'economia_comunitaria', { p_comunidade_id: comunidadeId })
}

// Totais concluídos da cooperativa: ações de publicações dos seus membros confirmados
// (função economia_cooperativa, que só responde a membros confirmados da cooperativa).
export async function obterEconomiaCooperativa(
  supabase: SupabaseClient,
  cooperativaId: string
): Promise<{ dados: EconomiaPorRamo; erro?: string }> {
  return chamarEconomia(supabase, 'economia_cooperativa', { p_cooperativa_id: cooperativaId })
}

// ---------------------------------------------------------------------------
// Atividades individuais de um ramo (para a página aberta ao clicar numa fatia)
// ---------------------------------------------------------------------------

export type AtividadeEconomia = {
  tipo: TipoEconomia
  origem: 'mercado' | 'servicos' | 'biblioteca' | 'roteiro' | 'jeira'
  item_id: string
  titulo: string
  data: string | null
  /** Membro que publicou o item (produtor, prestador, dono, criador da ajudada). */
  autor_id: string | null
  autor_nome: string | null
}

// Página de detalhe de cada origem.
export function linkDaAtividade(a: Pick<AtividadeEconomia, 'origem' | 'item_id'>): string {
  switch (a.origem) {
    case 'mercado':
      return `/produtos/${a.item_id}`
    case 'servicos':
      return `/banco-servicos/${a.item_id}`
    case 'biblioteca':
      return `/biblioteca/${a.item_id}`
    case 'roteiro':
      return `/cadeia-circular/${a.item_id}`
    case 'jeira':
      return `/ajudadas/${a.item_id}`
  }
}

// Endereço da página de atividades de um ramo, para a comunidade ou cooperativa dada.
export function linkDoRamo(ramo: string, entidade: { comunidadeId?: string; cooperativaId?: string }): string | null {
  if (entidade.comunidadeId) return `/economia/${ramo}?comunidade=${entidade.comunidadeId}`
  if (entidade.cooperativaId) return `/economia/${ramo}?cooperativa=${entidade.cooperativaId}`
  return null
}

export async function obterAtividadesRamo(
  supabase: SupabaseClient,
  entidade: { comunidadeId?: string; cooperativaId?: string },
  ramo: string
): Promise<{ atividades: AtividadeEconomia[]; erro?: string }> {
  const { data, error } = entidade.comunidadeId
    ? await supabase.rpc('economia_comunitaria_atividades', { p_comunidade_id: entidade.comunidadeId, p_ramo: ramo })
    : await supabase.rpc('economia_cooperativa_atividades', { p_cooperativa_id: entidade.cooperativaId, p_ramo: ramo })

  if (error) {
    console.error('[economia_atividades]', error.message, error.details || '', error.hint || '')
    return { atividades: [], erro: error.message }
  }
  const atividades = ((data as AtividadeEconomia[]) || []).filter((a) => TIPOS_VALIDOS.has(a.tipo))
  return { atividades }
}
