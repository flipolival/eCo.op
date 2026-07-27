import { createClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'

export function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// 10€ por cada bloco de 5 produtores confirmados na cooperativa.
export function blocosDeProdutores(numProdutores: number) {
  return Math.ceil(numProdutores / 5)
}

/**
 * Conta os produtores cobertos pelo plano da cooperativa (não todos os
 * confirmados — só os explicitamente marcados como cobertos) e ajusta
 * a subscrição Stripe da cooperativa (quantity = nº de blocos de 5).
 * Chamada sempre que essa lista muda (confirmação/saída de um membro,
 * ou alguém é adicionado/removido da cobertura).
 */
export async function recalcularSubscricaoCooperativa(cooperativaId: string) {
  const supabase = obterClienteAdmin()

  const { count } = await supabase
    .from('perfis')
    .select('user_id', { count: 'exact', head: true })
    .eq('cooperativa_id', cooperativaId)
    .eq('cooperativa_confirmada', true)
    .eq('cooperativa_coberto', true)
    .eq('tipo', 'produtor')

  const numProdutores = count || 0
  const blocos = blocosDeProdutores(numProdutores)

  const { data: cooperativa } = await supabase
    .from('cooperativas')
    .select('stripe_subscription_id, stripe_customer_id')
    .eq('id', cooperativaId)
    .maybeSingle()

  if (!cooperativa?.stripe_subscription_id) {
    // Ainda não há subscrição ativa (ex.: ninguém definiu o contacto de
    // faturação, ou o checkout ainda não foi concluído) — nada a fazer,
    // a quantidade correta é aplicada quando a subscrição for criada.
    return
  }

  if (blocos === 0) {
    await stripe.subscriptions.cancel(cooperativa.stripe_subscription_id)
    return
  }

  const subscricao = await stripe.subscriptions.retrieve(cooperativa.stripe_subscription_id)
  const item = subscricao.items.data[0]

  await stripe.subscriptions.update(cooperativa.stripe_subscription_id, {
    items: [{ id: item.id, quantity: blocos }],
    proration_behavior: 'create_prorations',
  })
}
