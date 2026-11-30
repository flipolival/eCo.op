import { after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'

const CATEGORIA_POR_TIPO: Record<string, string> = {
  pedido_troca_boletos: 'pedidos_servicos',
  resposta_pedido_servico: 'pedidos_servicos',
  estado_troca_boletos: 'pedidos_servicos',
  pedido_emprestimo: 'pedidos_biblioteca',
  resposta_pedido_biblioteca: 'pedidos_biblioteca',
  estado_emprestimo: 'pedidos_biblioteca',
  pedido_troca_circular: 'pedidos_circular',
  estado_troca_circular: 'pedidos_circular',
  resposta_pedido_circular: 'pedidos_circular',
  nova_encomenda: 'encomendas_mercado',
  estado_encomenda: 'encomendas_mercado',
  resposta_topico: 'forum',
  comentario_produtor: 'comentarios',
  comentario_cliente: 'comentarios',
  nova_mensagem: 'mensagens',
  boletos_desvalorizado: 'boletos',
}

export type NotificacaoParaEnviar = {
  userId: string
  tipo: string
  titulo: string
  mensagem?: string | null
  link?: string | null
}

/**
 * Cria a notificação dentro da app e, se as preferências do DESTINATÁRIO o
 * permitirem, despacha também o email e/ou o push. Corre no servidor, com um
 * cliente admin (service role) — só assim se leem as preferências de outra pessoa.
 *
 * Devolve false só se a notificação não pôde ser gravada. Se o destinatário
 * tiver a categoria desativada, não há nada a enviar e devolve true.
 * Tem de ser chamada dentro de um pedido (usa after() para email/push).
 */
export async function notificarUtilizador(
  supabase: SupabaseClient,
  baseUrl: string,
  { userId, tipo, titulo, mensagem, link }: NotificacaoParaEnviar
): Promise<boolean> {
  const categoria = CATEGORIA_POR_TIPO[tipo]

  let preferencias: Record<string, unknown> | null = null
  if (categoria) {
    const { data } = await supabase
      .from('preferencias_notificacoes')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    preferencias = data as Record<string, unknown> | null
  }

  // Sem registo de preferências ainda = valores por omissão (categorias
  // principais ativadas; email/push desligados, porque são opt-in).
  const categoriaDesativada = categoria && preferencias && preferencias[categoria] === false
  if (categoriaDesativada) return true

  const { error } = await supabase.from('notificacoes').insert({
    user_id: userId,
    tipo,
    titulo,
    mensagem: mensagem || null,
    link: link || null,
  })
  if (error) {
    console.error('Não foi possível gravar a notificação:', error)
    return false
  }

  // O envio de email/push depende só da preferência específica desta
  // categoria+canal — por omissão (sem registo ainda) assume-se "sim".
  const emailPermitido = !categoria || preferencias?.[`${categoria}_email`] !== false
  const pushPermitido = !categoria || preferencias?.[`${categoria}_push`] !== false

  const corpo = JSON.stringify({ userId, titulo, mensagem, link })
  const enviar = (rota: string) =>
    fetch(`${baseUrl}/api/${rota}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
    }).catch((erro) => console.error(`Falha ao chamar ${rota}:`, erro))

  // after() garante que o envio termina mesmo depois de a resposta ser devolvida.
  after(async () => {
    const envios: Promise<unknown>[] = []
    if (emailPermitido) envios.push(enviar('enviar-email-notificacao'))
    if (preferencias?.push_ativado && pushPermitido) envios.push(enviar('enviar-push-notificacao'))
    await Promise.allSettled(envios)
  })

  return true
}
