import type { SupabaseClient } from '@supabase/supabase-js'
import { UUID_REGEX } from '@/lib/notificacoesServidor'

// Verifica, no servidor e com o cliente de serviço, que existe uma relação real
// na base de dados entre quem pede a notificação (remetente) e quem a recebe
// (destinatário). Em todos os fluxos da app a linha de origem (mensagem,
// encomenda, pedido, troca, resposta...) é gravada ANTES de se pedir a
// notificação, por isso basta confirmar que essa linha existe.
//
// Qualquer erro da base de dados conta como "sem relação": falha fechado.

type Resultado = { data: unknown[] | null; error: { message: string } | null }

async function algum(consulta: PromiseLike<Resultado>): Promise<boolean> {
  const { data, error } = await consulta
  if (error) {
    console.error('[relacoesNotificacao] erro ao verificar a relação (pedido recusado):', error.message)
    return false
  }
  return (data?.length ?? 0) > 0
}

async function idsProdutor(supabase: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('produtores').select('id').eq('user_id', userId).limit(50)
  if (error) {
    console.error('[relacoesNotificacao] erro ao ler produtores:', error.message)
    return []
  }
  return (data ?? []).map((p: { id: string }) => p.id)
}

/** Ids (user_id) de grupos partilhados: devolve true se os dois estão no mesmo grupo. */
async function partilhamGrupo(
  supabase: SupabaseClient,
  tabela: 'comunidade_membros' | 'cooperativa_membros',
  colunaGrupo: 'comunidade_id' | 'cooperativa_id',
  de: string,
  para: string
): Promise<boolean> {
  const { data, error } = await supabase.from(tabela).select(colunaGrupo).eq('user_id', de).limit(200)
  if (error) {
    console.error(`[relacoesNotificacao] erro ao ler ${tabela}:`, error.message)
    return false
  }
  const grupos = (data ?? []).map((l) => (l as unknown as Record<string, string>)[colunaGrupo])
  if (grupos.length === 0) return false
  return algum(supabase.from(tabela).select('user_id').eq('user_id', para).in(colunaGrupo, grupos).limit(1))
}

type Verificador = (supabase: SupabaseClient, de: string, para: string) => Promise<boolean>

/** Troca/empréstimo/pedido em que os dois participam, em qualquer sentido. */
function ouAmbosSentidos(colunaA: string, colunaB: string, de: string, para: string) {
  return `and(${colunaA}.eq.${de},${colunaB}.eq.${para}),and(${colunaA}.eq.${para},${colunaB}.eq.${de})`
}

const VERIFICADORES: Record<string, Verificador> = {
  // Banco de Serviços
  pedido_troca_boletos: (s, de, para) =>
    algum(s.from('boletos_trocas').select('id').eq('solicitante_id', de).eq('prestador_id', para).limit(1)),
  estado_troca_boletos: (s, de, para) =>
    algum(s.from('boletos_trocas').select('id').or(ouAmbosSentidos('prestador_id', 'solicitante_id', de, para)).limit(1)),
  resposta_pedido_servico: (s, _de, para) => algum(s.from('pedidos_servicos').select('id').eq('user_id', para).limit(1)),

  // Biblioteca de Coisas
  pedido_emprestimo: (s, de, para) =>
    algum(s.from('biblioteca_emprestimos').select('id').eq('requisitante_id', de).eq('dono_id', para).limit(1)),
  estado_emprestimo: (s, de, para) =>
    algum(s.from('biblioteca_emprestimos').select('id').or(ouAmbosSentidos('dono_id', 'requisitante_id', de, para)).limit(1)),
  resposta_pedido_biblioteca: (s, _de, para) => algum(s.from('pedidos_biblioteca').select('id').eq('user_id', para).limit(1)),

  // Roteiro de Materiais
  pedido_troca_circular: (s, de, para) =>
    algum(s.from('trocas_circulares').select('id').eq('solicitante_id', de).eq('publicador_id', para).limit(1)),
  estado_troca_circular: (s, de, para) =>
    algum(s.from('trocas_circulares').select('id').or(ouAmbosSentidos('publicador_id', 'solicitante_id', de, para)).limit(1)),
  resposta_pedido_circular: (s, _de, para) => algum(s.from('pedidos_circular').select('id').eq('user_id', para).limit(1)),

  // Mercado: o comprador encomenda a um produtor, e o produtor atualiza o estado.
  nova_encomenda: async (s, de, para) => {
    const ids = await idsProdutor(s, para)
    if (ids.length === 0) return false
    return algum(s.from('encomendas').select('id').eq('comprador_id', de).in('produtor_id', ids).limit(1))
  },
  estado_encomenda: async (s, de, para) => {
    const ids = await idsProdutor(s, de)
    if (ids.length === 0) return false
    return algum(s.from('encomendas').select('id').eq('comprador_id', para).in('produtor_id', ids).limit(1))
  },

  // Fórum: quem notifica tem de ter respondido a um tópico do destinatário.
  resposta_topico: async (s, de, para) => {
    const { data, error } = await s
      .from('forum_respostas')
      .select('topico_id')
      .eq('autor_id', de)
      .order('criado_em', { ascending: false })
      .limit(200)
    if (error || !data || data.length === 0) {
      if (error) console.error('[relacoesNotificacao] erro ao ler forum_respostas:', error.message)
      return false
    }
    const topicos = data.map((r: { topico_id: string }) => r.topico_id)
    return algum(s.from('forum_topicos').select('id').eq('autor_id', para).in('id', topicos).limit(1))
  },

  // Comentários: de um utilizador sobre um produtor, e de um produtor sobre um utilizador.
  comentario_produtor: async (s, de, para) => {
    const ids = await idsProdutor(s, para)
    if (ids.length === 0) return false
    return algum(s.from('comentarios_produtor').select('id').eq('user_id', de).in('produtor_id', ids).limit(1))
  },
  comentario_cliente: async (s, de, para) => {
    const ids = await idsProdutor(s, de)
    if (ids.length === 0) return false
    return algum(s.from('comentarios_utilizador').select('id').eq('utilizador_id', para).in('autor_produtor_id', ids).limit(1))
  },

  // Mensagens: conversa direta, ou o mesmo grupo (comunidade ou cooperativa).
  nova_mensagem: async (s, de, para) => {
    if (await algum(s.from('mensagens').select('id').eq('remetente_id', de).eq('destinatario_id', para).limit(1))) return true
    if (await partilhamGrupo(s, 'comunidade_membros', 'comunidade_id', de, para)) return true
    return partilhamGrupo(s, 'cooperativa_membros', 'cooperativa_id', de, para)
  },
}

/**
 * Verdadeiro se existir uma relação real entre os dois utilizadores para este
 * tipo de notificação. Tipos sem verificador (ou ids inválidos) são recusados.
 */
export async function existeRelacao(supabase: SupabaseClient, remetenteId: string, destinatarioId: string, tipo: string): Promise<boolean> {
  const verificador = VERIFICADORES[tipo]
  // Os ids entram em filtros .or(...): só passam UUIDs.
  if (!verificador || !UUID_REGEX.test(remetenteId) || !UUID_REGEX.test(destinatarioId)) return false
  try {
    return await verificador(supabase, remetenteId, destinatarioId)
  } catch (e) {
    console.error('[relacoesNotificacao] falha inesperada (pedido recusado):', e)
    return false
  }
}

/** Tipos para os quais existe verificação (deve coincidir com TIPOS_DO_BROWSER). */
export const TIPOS_COM_VERIFICACAO = new Set(Object.keys(VERIFICADORES))
