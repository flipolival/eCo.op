import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { obterClienteAdmin } from '@/lib/mensalidade'
import Stripe from 'stripe'

/**
 * Sincroniza o estado da subscrição Stripe (mensalidade individual ou
 * de cooperativa, distinguidas por subscription.metadata.tipo) com as
 * tabelas mensalidades / cooperativas.
 */
export async function POST(request: NextRequest) {
  const corpo = await request.text()
  const assinatura = request.headers.get('stripe-signature')

  let evento: Stripe.Event
  try {
    evento = stripe.webhooks.constructEvent(corpo, assinatura!, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err) {
    return NextResponse.json({ error: 'Assinatura inválida.' }, { status: 400 })
  }

  const admin = obterClienteAdmin()

  async function aplicarEstado(subscriptionId: string, estado: 'ativa' | 'atrasada' | 'cancelada') {
    const subscricao = await stripe.subscriptions.retrieve(subscriptionId)
    const tipo = subscricao.metadata?.tipo

    if (tipo === 'cooperativa') {
      await admin.from('cooperativas').update({ estado }).eq('id', subscricao.metadata.cooperativa_id)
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
          await admin.from('cooperativas')
            .update({ stripe_subscription_id: subscriptionId, estado: 'ativa' })
            .eq('id', subscricao.metadata.cooperativa_id)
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
      if (fatura.subscription) await aplicarEstado(fatura.subscription as string, 'ativa')
      break
    }
    case 'invoice.payment_failed': {
      const fatura = evento.data.object as Stripe.Invoice
      if (fatura.subscription) await aplicarEstado(fatura.subscription as string, 'atrasada')
      break
    }
    case 'customer.subscription.deleted': {
      const subscricao = evento.data.object as Stripe.Subscription
      await aplicarEstado(subscricao.id, 'cancelada')
      break
    }
  }

  return NextResponse.json({ recebido: true })
}
