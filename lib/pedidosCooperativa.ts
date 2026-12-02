import type { SupabaseClient } from '@supabase/supabase-js'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'
import { criarNotificacao } from '@/lib/notificacoesServidor'

/** Durante quantos dias o link do email (token) de um pedido de entrada pode ser usado. */
export const VALIDADE_LINK_PEDIDO_DIAS = 14

export type PedidoCarregado = {
  pedido: { id: string; user_id: string; cooperativa_id: string; estado: string; criado_em: string | null }
  cooperativa: { id: string; nome: string }
  perfil: { nome_exibicao: string | null; cooperativa_nome: string | null; cooperativa_confirmada: boolean | null } | null
}

/**
 * O link do email deste pedido já passou do prazo? Conta desde a criação do pedido.
 * Só vale para o link (token): os administradores da cooperativa continuam a poder
 * responder na app a um pedido pendente, e um novo pedido de entrada gera um link novo.
 * Sem data, conta como expirado (falha fechado).
 */
export function linkPedidoExpirado(pedido: { criado_em: string | null }, agora = Date.now()): boolean {
  const criado = pedido.criado_em ? new Date(pedido.criado_em).getTime() : NaN
  if (Number.isNaN(criado)) return true
  return agora - criado > VALIDADE_LINK_PEDIDO_DIAS * 24 * 3600 * 1000
}

/** Carrega um pedido de entrada (pelo token do email ou pelo id) com a cooperativa e a pessoa. */
export async function carregarPedido(
  supabase: SupabaseClient,
  filtro: { token?: string; id?: string }
): Promise<PedidoCarregado | null> {
  let consulta = supabase.from('cooperativa_pedidos').select('id, user_id, cooperativa_id, estado, criado_em')
  if (filtro.token) consulta = consulta.eq('token', filtro.token)
  else if (filtro.id) consulta = consulta.eq('id', filtro.id)
  else return null

  const { data: pedido } = await consulta.maybeSingle()
  if (!pedido) return null

  const [{ data: cooperativa }, { data: perfil }] = await Promise.all([
    supabase.from('cooperativas').select('id, nome').eq('id', pedido.cooperativa_id).maybeSingle(),
    supabase.from('perfis').select('nome_exibicao, cooperativa_nome, cooperativa_confirmada').eq('user_id', pedido.user_id).maybeSingle(),
  ])
  if (!cooperativa) return null
  return { pedido, cooperativa, perfil }
}

async function notificar(supabase: SupabaseClient, userId: string, tipo: string, titulo: string, mensagem: string) {
  try {
    await criarNotificacao(supabase, { userId, tipo, titulo, mensagem, link: '/perfil/cooperativa' })
  } catch {
    // Falha silenciosa: a notificação não deve bloquear a resposta da cooperativa.
  }
}

/** Confirma ou rejeita um pedido de entrada pendente. Quem chama já verificou que pode fazê-lo. */
export async function aplicarRespostaPedido(
  supabase: SupabaseClient,
  carregado: PedidoCarregado,
  acao: 'confirmar' | 'rejeitar'
): Promise<{ ok: true } | { ok: false; erro: string; jaRespondido?: boolean }> {
  const { pedido, cooperativa, perfil } = carregado
  const agora = new Date().toISOString()

  // "Reserva" o pedido de forma atómica: o update só acontece se o estado ainda
  // for 'pendente'. Se duas respostas chegarem ao mesmo tempo, só uma ganha; a
  // outra não encontra nenhuma linha e é recusada (em vez de aplicar duas vezes).
  const novoEstado = acao === 'confirmar' ? 'confirmado' : 'rejeitado'
  const { data: reservado, error: erroReserva } = await supabase
    .from('cooperativa_pedidos')
    .update({ estado: novoEstado, respondido_em: agora })
    .eq('id', pedido.id)
    .eq('estado', 'pendente')
    .select('id')
  if (erroReserva) return { ok: false, erro: erroReserva.message }
  if (!reservado || reservado.length === 0) {
    return { ok: false, erro: 'Este pedido já foi respondido.', jaRespondido: true }
  }

  // Pedido pendente guardado no perfil só para quem ainda não tem nenhuma cooperativa.
  const pendenteNoPerfil =
    !!perfil && !perfil.cooperativa_confirmada && perfil.cooperativa_nome?.toLowerCase() === cooperativa.nome.toLowerCase()

  if (acao === 'rejeitar') {
    if (pendenteNoPerfil) {
      await supabase
        .from('perfis')
        .update({ cooperativa_nome: null, cooperativa_confirmada: false, cooperativa_id: null, cooperativa_coberto: false })
        .eq('user_id', pedido.user_id)
    }
    await notificar(
      supabase,
      pedido.user_id,
      'cooperativa_rejeitada',
      'O teu pedido de entrada na cooperativa não foi confirmado',
      `A cooperativa "${cooperativa.nome}" não confirmou o teu pedido. Se achas que é um engano, contacta diretamente a cooperativa.`
    )
    return { ok: true }
  }

  // Passa a membro (um trigger atualiza a cooperativa principal do perfil).
  const { error } = await supabase
    .from('cooperativa_membros')
    .upsert({ user_id: pedido.user_id, cooperativa_id: cooperativa.id }, { onConflict: 'user_id,cooperativa_id', ignoreDuplicates: true })
  if (error) {
    // Falhou: devolve o pedido a 'pendente' para se poder tentar outra vez.
    await supabase
      .from('cooperativa_pedidos')
      .update({ estado: 'pendente', respondido_em: null })
      .eq('id', pedido.id)
      .eq('estado', 'confirmado')
    return { ok: false, erro: error.message }
  }

  await recalcularSubscricaoCooperativa(cooperativa.id)
  await notificar(
    supabase,
    pedido.user_id,
    'cooperativa_confirmada',
    'A tua pertença à cooperativa foi confirmada!',
    `A cooperativa "${cooperativa.nome}" confirmou a tua entrada. Já tens acesso às vantagens associadas.`
  )
  return { ok: true }
}

/** Ids dos utilizadores que administram a cooperativa. */
export async function listarAdministradores(supabase: SupabaseClient, cooperativaId: string): Promise<string[]> {
  const { data } = await supabase
    .from('cooperativa_membros')
    .select('user_id')
    .eq('cooperativa_id', cooperativaId)
    .eq('e_admin', true)
  const ids = (data || []).map((l: { user_id: string }) => l.user_id)
  // Os administradores gerais da eCo.op tratam dos pedidos na página Admin, não como
  // administradores da cooperativa: uma cooperativa em que só eles administram conta como
  // "sem administradores" (os pedidos de entrada vão para a página Admin).
  const gerais = await idsAdministradoresGerais(supabase, ids)
  return ids.filter((id) => !gerais.has(id))
}

/** Dos ids indicados, quais são administradores gerais da eCo.op (perfis.eh_admin)? */
export async function idsAdministradoresGerais(supabase: SupabaseClient, userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set()
  const { data } = await supabase.from('perfis').select('user_id').in('user_id', userIds).eq('eh_admin', true)
  return new Set((data || []).map((p: { user_id: string }) => p.user_id))
}

/** Esta pessoa administra esta cooperativa? */
export async function ehAdministrador(supabase: SupabaseClient, userId: string, cooperativaId: string): Promise<boolean> {
  const { data } = await supabase
    .from('cooperativa_membros')
    .select('user_id')
    .eq('user_id', userId)
    .eq('cooperativa_id', cooperativaId)
    .eq('e_admin', true)
    .maybeSingle()
  if (!data) return false
  // O administrador geral não responde a pedidos de entrada como administrador da cooperativa: faz-o na página Admin.
  return !(await idsAdministradoresGerais(supabase, [userId])).has(userId)
}
