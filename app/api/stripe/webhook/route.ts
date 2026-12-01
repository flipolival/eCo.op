import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { obterClienteAdmin } from '@/lib/mensalidade'
import Stripe from 'stripe'
import { UUID_REGEX } from '@/lib/notificacoesServidor'

type EstadoMensalidade = 'ativa' | 'atrasada' | 'cancelada'

/**
 * Id da subscrição de uma fatura. O formato do evento depende da versão de API
 * configurada no endpoint do webhook (no painel do Stripe), não da `apiVersion`
 * do SDK: até 2024-06-20 vem em `fatura.subscription`; de 2025-03-31 em diante
 * vem em `fatura.parent.subscription_details.subscription`. Aceitam-se ambos.
 */
function idSubscricaoDaFatura(fatura: Stripe.Invoice): string | null {
  const antigo = fatura.subscription as string | { id: string } | null | undefined
  const novo = (fatura as unknown as {
    parent?: { subscription_details?: { subscription?: string | { id: string } | null } | null } | null
  }).parent?.subscription_details?.subscription
  const bruto = antigo ?? novo
  if (!bruto) return null
  return typeof bruto === 'string' ? bruto : bruto.id
}

/**
 * Id da cooperativa guardado nos metadados da subscrição, ou null se faltar ou
 * não for um UUID. Sem esta validação, um evento sem `cooperativa_id` fazia
 * `update ... eq('id', undefined)`, que falha na base de dados e deixava o
 * Stripe a reenviar o evento para sempre (um reenvio nunca o corrigiria).
 */
function cooperativaIdDaSubscricao(subscricao: Stripe.Subscription): string | null {
  const id = subscricao.metadata?.cooperativa_id
  return typeof id === 'string' && UUID_REGEX.test(id) ? id : null
}

/** Estado da app para cada estado de subscrição do Stripe (null = não alterar). */
function estadoDaSubscricao(status: Stripe.Subscription.Status): EstadoMensalidade | null {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'ativa'
    case 'past_due':
    case 'unpaid':
      return 'atrasada'
    case 'canceled':
    case 'incomplete_expired':
      return 'cancelada'
    default:
      return null // incomplete, paused: sem alteração
  }
}

/**
 * Sincroniza o estado da subscrição Stripe (mensalidade individual ou
 * de cooperativa, distinguidas por subscription.metadata.tipo) com as
 * tabelas mensalidades / cooperativas.
 */
export async function POST(request: NextRequest) {
  const corpo = await request.text()
  const assinatura = request.headers.get('stripe-signature')

  if (!assinatura || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Assinatura em falta.' }, { status: 400 })
  }

  let evento: Stripe.Event
  try {
    evento = stripe.webhooks.constructEvent(corpo, assinatura, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (err) {
    return NextResponse.json({ error: 'Assinatura inválida.' }, { status: 400 })
  }

  const admin = obterClienteAdmin()

  // Idempotência: o Stripe pode reenviar o mesmo evento. Regista-se o id
  // antes de processar; se já existir (violação de chave primária), ignora-se.
  // Se o processamento falhar, o registo é apagado para o Stripe poder repetir.
  const { error: erroRegisto } = await admin.from('stripe_eventos_processados').insert({ id: evento.id })
  if (erroRegisto) {
    if (erroRegisto.code === '23505') return NextResponse.json({ recebido: true, duplicado: true })
    console.error('Webhook: não foi possível registar o evento', erroRegisto)
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 })
  }

  try {
    await processarEvento(evento)
  } catch (erro) {
    console.error('Webhook falhou, evento será repetido pelo Stripe:', erro)
    await admin.from('stripe_eventos_processados').delete().eq('id', evento.id)
    return NextResponse.json({ error: 'Erro ao processar o evento.' }, { status: 500 })
  }

  return NextResponse.json({ recebido: true })

  async function processarEvento(evento: Stripe.Event) {

    async function aplicarEstado(subscriptionId: string, estado: EstadoMensalidade, subscricaoObtida?: Stripe.Subscription) {
      const subscricao = subscricaoObtida ?? await stripe.subscriptions.retrieve(subscriptionId)
      const tipo = subscricao.metadata?.tipo

      if (tipo === 'cooperativa') {
        const cooperativaId = cooperativaIdDaSubscricao(subscricao)
        if (!cooperativaId) {
          // Dados inválidos: repetir o evento não os corrige, por isso confirma-se
          // (200) e regista-se, em vez de devolver 500 e ser reenviado.
          console.error('Webhook: subscrição de cooperativa sem cooperativa_id válido nos metadados', subscriptionId)
          return
        }
        // Eventos atrasados de uma subscrição antiga (já cancelada e substituída)
        // não podem mexer no estado da subscrição nova.
        const { data: atual } = await admin
          .from('cooperativas')
          .select('stripe_subscription_id')
          .eq('id', cooperativaId)
          .maybeSingle()
        if (atual?.stripe_subscription_id && atual.stripe_subscription_id !== subscriptionId) return
        await admin.from('cooperativas').update({ estado }).eq('id', cooperativaId)
      } else {
        await admin.from('mensalidades').update({ estado, atualizado_em: new Date().toISOString() }).eq('stripe_subscription_id', subscriptionId)
      }
    }

    switch (evento.type) {
      case 'checkout.session.completed': {
        const sessao = evento.data.object as Stripe.Checkout.Session
        if (sessao.mode === 'subscription' && sessao.subscription) {
          const subscriptionId = sessao.subscription as string
          const subscricao = await stripe.subscriptions.retrieve(subscriptionId)
          if (subscricao.metadata?.tipo === 'cooperativa') {
            const cooperativaId = cooperativaIdDaSubscricao(subscricao)
            if (!cooperativaId) {
              // Ver cooperativaIdDaSubscricao: confirma-se o evento em vez de o repetir.
              console.error('Webhook: checkout de cooperativa sem cooperativa_id válido nos metadados', subscriptionId)
              break
            }
            await admin.from('cooperativas')
              .update({ stripe_subscription_id: subscriptionId, estado: 'ativa' })
              .eq('id', cooperativaId)

            // A cooperativa passa a cobrir por omissão os produtores já
            // confirmados — só agora que a subscrição existe de facto.
            const { data: produtores } = await admin
              .from('cooperativa_membros')
              .select('user_id, perfis!inner(tipo)')
              .eq('cooperativa_id', cooperativaId)
              .eq('perfis.tipo', 'produtor')
            const ids = (produtores || []).map((p: { user_id: string }) => p.user_id)
            if (ids.length > 0) {
              await admin
                .from('cooperativa_membros')
                .update({ coberto: true })
                .eq('cooperativa_id', cooperativaId)
                .in('user_id', ids)
            }
          } else if (subscricao.metadata?.user_id) {
            await admin.from('mensalidades')
              .update({ stripe_subscription_id: subscriptionId, estado: 'ativa' })
              .eq('user_id', subscricao.metadata.user_id)
          }
        }
        break
      }
      case 'invoice.paid': {
        const fatura = evento.data.object as Stripe.Invoice
        const idSub = idSubscricaoDaFatura(fatura)
        if (idSub) await aplicarEstado(idSub, 'ativa')
        break
      }
      case 'invoice.payment_failed': {
        const fatura = evento.data.object as Stripe.Invoice
        const idSub = idSubscricaoDaFatura(fatura)
        if (idSub) await aplicarEstado(idSub, 'atrasada')
        break
      }
      case 'customer.subscription.updated': {
        // Vai-se buscar o estado atual ao Stripe: os eventos podem chegar fora
        // de ordem e o do payload pode já estar desatualizado.
        const doEvento = evento.data.object as Stripe.Subscription
        const atual = await stripe.subscriptions.retrieve(doEvento.id)
        const estado = estadoDaSubscricao(atual.status)
        if (estado) await aplicarEstado(atual.id, estado, atual)
        break
      }
      case 'customer.subscription.deleted': {
        const subscricao = evento.data.object as Stripe.Subscription
        await aplicarEstado(subscricao.id, 'cancelada')
        break
      }
    }
  }
}
