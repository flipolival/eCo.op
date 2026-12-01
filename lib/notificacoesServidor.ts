import type { SupabaseClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import { escaparHtml } from '@/lib/enviarEmail'
import { lerEnv, descreverEnv } from '@/lib/env'

// Tudo aqui corre só no servidor, com o cliente de serviço. As rotas /api
// chamam estas funções diretamente (em vez de se chamarem umas às outras por
// HTTP), por isso já não há rotas internas de email/push expostas.

export const CATEGORIA_POR_TIPO: Record<string, string> = {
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

/**
 * Tipos que uma pessoa com sessão pode pedir a /api/notificar. Os tipos
 * gerados só pelo servidor (cooperativa_*, feedback_forum,
 * boletos_desvalorizado, produto_disponivel, ...) ficam de fora.
 */
export const TIPOS_DO_BROWSER = new Set<string>([
  ...Object.keys(CATEGORIA_POR_TIPO).filter((t) => t !== 'boletos_desvalorizado'),
])

export type CategoriaNovidade = 'novos_produtos' | 'novos_servicos' | 'novos_itens_biblioteca' | 'novos_materiais_circulares'

/** Tipos de "novidade" aceites em /api/notificar-novidade e a categoria a que pertencem. */
export const CATEGORIA_POR_TIPO_NOVIDADE: Record<string, CategoriaNovidade> = {
  novo_produto_mercado: 'novos_produtos',
  novo_servico: 'novos_servicos',
  novo_item_biblioteca: 'novos_itens_biblioteca',
  novo_material_circular: 'novos_materiais_circulares',
  pedido_servico_comunidade: 'novos_servicos',
  pedido_biblioteca_comunidade: 'novos_itens_biblioteca',
  pedido_circular_comunidade: 'novos_materiais_circulares',
}

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Só aceita caminhos dentro da própria app (nunca um endereço externo). */
export function linkInterno(link: unknown): string | null {
  if (typeof link !== 'string') return null
  const l = link.trim()
  if (!l || l.length > 300) return null
  if (!l.startsWith('/') || l.startsWith('//') || l.includes('\\') || /[\s\u0000-\u001f]/.test(l)) return null
  return l
}

/** Texto simples, sem caracteres de controlo e com tamanho máximo. */
export function limparTexto(valor: unknown, max: number): string | null {
  if (typeof valor !== 'string') return null
  const t = valor.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max)
  return t || null
}

type DadosNotificacao = {
  userId: string
  titulo: string
  mensagem?: string | null
  link?: string | null
}

async function emLotes<T>(itens: T[], tamanho: number, fn: (item: T) => Promise<unknown>) {
  for (let i = 0; i < itens.length; i += tamanho) {
    await Promise.allSettled(itens.slice(i, i + tamanho).map(fn))
  }
}

/** Envia por email uma notificação já criada na app (Resend). */
export async function enviarEmailNotificacao(supabase: SupabaseClient, { userId, titulo, mensagem, link }: DadosNotificacao) {
  const resendApiKey = lerEnv('RESEND_API_KEY')
  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ecoop-app.com'

  if (!resendApiKey) {
    console.log('[email de notificação - RESEND_API_KEY não configurado]', { userId, titulo })
    return false
  }

  const { data: userData, error: erroUser } = await supabase.auth.admin.getUserById(userId)
  if (erroUser || !userData.user?.email) return false

  const caminho = linkInterno(link)
  const linkCompleto = caminho ? `${siteUrl}${caminho}` : siteUrl

  const html = `
    <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto; color: #2b2620;">
      <h2 style="color: #2b3018;">${escaparHtml(titulo)}</h2>
      ${mensagem ? `<p>${escaparHtml(mensagem)}</p>` : ''}
      <p><a href="${escaparHtml(linkCompleto)}" style="background: #614051; color: white; padding: 0.6rem 1.2rem; border-radius: 6px; text-decoration: none; display: inline-block;">Ver na eCo.op</a></p>
      <p style="font-size: 0.8rem; color: #5a5346; margin-top: 2rem;">
        Estás a receber isto porque ativaste notificações por email nas preferências da tua conta eCo.op.
        Podes desativar em qualquer momento em Perfil → Preferências de notificações.
      </p>
    </div>
  `

  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: remetente, to: userData.user.email, subject: titulo, html }),
    })
    if (!resposta.ok) {
      console.error('[Resend] falha ao enviar email de notificação:', await resposta.text(), descreverEnv('RESEND_API_KEY'))
      return false
    }
    return true
  } catch (e) {
    console.error('[Resend] erro de rede ao enviar email de notificação:', e)
    return false
  }
}

/** Envia um push (Web Push) para as subscrições da pessoa. */
export async function enviarPushNotificacao(supabase: SupabaseClient, { userId, titulo, mensagem, link }: DadosNotificacao) {
  const vapidPublica = lerEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY')
  const vapidPrivada = lerEnv('VAPID_PRIVATE_KEY')
  // Chaves VAPID ainda não configuradas: o push real não está ligado neste ambiente.
  if (!vapidPublica || !vapidPrivada) {
    console.error('[push] chaves VAPID em falta no servidor (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)')
    return false
  }

  try {
    webpush.setVapidDetails('mailto:contacto@tinspirar.org', vapidPublica, vapidPrivada)
  } catch (erro) {
    console.error('[push] chaves VAPID inválidas:', erro instanceof Error ? erro.message : erro, descreverEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY'), descreverEnv('VAPID_PRIVATE_KEY'))
    return false
  }

  const { data: subscricoes, error: erroSubscricoes } = await supabase.from('push_subscriptions').select('*').eq('user_id', userId)
  if (erroSubscricoes) console.error('[push] erro a ler push_subscriptions:', erroSubscricoes.message)
  if (!subscricoes || subscricoes.length === 0) {
    console.warn('[push] sem subscrições guardadas para o utilizador', userId)
    return false
  }

  const payload = JSON.stringify({ titulo, mensagem, link: linkInterno(link) })

  await Promise.all(
    subscricoes.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.chave_p256dh, auth: sub.chave_auth } },
          payload
        )
      } catch (erro) {
        // Subscrição expirada/inválida: remove-a para não voltar a tentar em vão.
        const codigo = (erro as { statusCode?: number } | null)?.statusCode
        if (codigo === 404 || codigo === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id)
        }
        console.error('[push] falha ao enviar', {
          statusCode: codigo,
          corpo: (erro as { body?: string } | null)?.body,
          endpoint: String(sub.endpoint).slice(0, 60),
        })
      }
    })
  )
  return true
}

/**
 * Cria a notificação dentro da app e, se as preferências do DESTINATÁRIO o
 * permitirem, envia também o email e/ou o push. Quem chama é responsável por
 * já ter verificado que a notificação pode ser criada (sessão, tipo, limites).
 * Devolve false só se a notificação não pôde ser gravada (categoria desativada
 * pelo destinatário conta como sucesso: não havia nada a enviar).
 */
export async function criarNotificacao(
  supabase: SupabaseClient,
  { userId, tipo, titulo, mensagem, link }: DadosNotificacao & { tipo: string }
): Promise<boolean> {
  const categoria = CATEGORIA_POR_TIPO[tipo]
  const mensagemFinal = mensagem || null
  const linkFinal = linkInterno(link)

  // As preferências são lidas sempre: mesmo os tipos sem categoria precisam de
  // saber se a pessoa ativou o push (push_ativado), senão nunca o recebem.
  const { data: preferenciasLidas } = await supabase.from('preferencias_notificacoes').select('*').eq('user_id', userId).maybeSingle()
  const preferencias: Record<string, unknown> | null = preferenciasLidas

  // Sem registo de preferências ainda = valores por omissão.
  const categoriaDesativada = categoria && preferencias && preferencias[categoria] === false
  if (categoriaDesativada) return true

  const { error } = await supabase
    .from('notificacoes')
    .insert({ user_id: userId, tipo, titulo, mensagem: mensagemFinal, link: linkFinal })
  if (error) {
    console.error('Não foi possível gravar a notificação:', error)
    return false
  }

  const emailPermitido = !categoria || preferencias?.[`${categoria}_email`] !== false
  const pushPermitido = !categoria || preferencias?.[`${categoria}_push`] !== false
  const dados = { userId, titulo, mensagem: mensagemFinal, link: linkFinal }

  const envios: Promise<unknown>[] = []
  if (emailPermitido) envios.push(enviarEmailNotificacao(supabase, dados))
  if (preferencias?.push_ativado && pushPermitido) envios.push(enviarPushNotificacao(supabase, dados))
  await Promise.allSettled(envios)
  return true
}

type SubscritorNovidade = { user_id: string; push_ativado?: boolean; [chave: string]: unknown }

/**
 * Avisa todos os utilizadores que ativaram uma categoria de "novidades".
 * Devolve quantas pessoas foram avisadas.
 */
export async function criarNotificacaoNovidade(
  supabase: SupabaseClient,
  {
    categoria,
    excluirUserId,
    tipo,
    titulo,
    mensagem,
    link,
  }: { categoria: CategoriaNovidade; excluirUserId: string; tipo: string; titulo: string; mensagem?: string | null; link?: string | null }
) {
  const { data: subscritores } = await supabase
    .from('preferencias_notificacoes')
    .select(`user_id, push_ativado, ${categoria}_email, ${categoria}_push`)
    .eq(categoria, true)
    .neq('user_id', excluirUserId)

  if (!subscritores || subscritores.length === 0) return 0

  const mensagemFinal = mensagem || null
  const linkFinal = linkInterno(link)

  await supabase.from('notificacoes').insert(
    (subscritores as unknown as SubscritorNovidade[]).map((s) => ({ user_id: s.user_id, tipo, titulo, mensagem: mensagemFinal, link: linkFinal }))
  )

  await emLotes(subscritores as unknown as SubscritorNovidade[], 10, async (s) => {
    const dados = { userId: s.user_id as string, titulo, mensagem: mensagemFinal, link: linkFinal }
    const envios: Promise<unknown>[] = []
    if (s[`${categoria}_email`] !== false) envios.push(enviarEmailNotificacao(supabase, dados))
    if (s.push_ativado && s[`${categoria}_push`] !== false) envios.push(enviarPushNotificacao(supabase, dados))
    await Promise.allSettled(envios)
  })

  return subscritores.length
}
