import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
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

/** Subscrição Stripe que já não pode ser alterada (cancelada ou expirada), ou que já nem existe (null). */
export function subscricaoTerminada(subscricao: Stripe.Subscription | null): boolean {
  return !subscricao || subscricao.status === 'canceled' || subscricao.status === 'incomplete_expired'
}

/** Lê a subscrição no Stripe; devolve null se já não existir (resource_missing). */
export async function obterSubscricaoOuNull(subscriptionId: string): Promise<Stripe.Subscription | null> {
  try {
    return await stripe.subscriptions.retrieve(subscriptionId)
  } catch (erro) {
    if ((erro as { code?: string } | null)?.code === 'resource_missing') return null
    throw erro
  }
}

/**
 * Depois de a subscrição da cooperativa terminar: limpa o id (para ser possível
 * criar outra em /admin/mensalidades-cooperativas) e marca o estado como
 * cancelada. O cliente Stripe (stripe_customer_id) fica, para ser reaproveitado.
 */
export async function limparSubscricaoCooperativa(supabase: SupabaseClient, cooperativaId: string) {
  const { error } = await supabase
    .from('cooperativas')
    .update({ stripe_subscription_id: null, estado: 'cancelada' })
    .eq('id', cooperativaId)
  if (error) throw new Error(`Não foi possível limpar a subscrição da cooperativa: ${error.message}`)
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

  const { count, error: erroContagem } = await supabase
    .from('cooperativa_membros')
    .select('user_id, perfis!inner(tipo)', { count: 'exact', head: true })
    .eq('cooperativa_id', cooperativaId)
    .eq('coberto', true)
    .eq('perfis.tipo', 'produtor')

  // Sem isto, um erro da base de dados dava count = null → 0 blocos → a
  // subscrição era cancelada. Quem chama trata o erro.
  if (erroContagem) throw new Error(`Não foi possível contar os produtores cobertos: ${erroContagem.message}`)

  const numProdutores = count || 0
  const blocos = blocosDeProdutores(numProdutores)

  const { data: cooperativa, error: erroCooperativa } = await supabase
    .from('cooperativas')
    .select('stripe_subscription_id, stripe_customer_id')
    .eq('id', cooperativaId)
    .maybeSingle()
  if (erroCooperativa) throw new Error(`Não foi possível ler a cooperativa: ${erroCooperativa.message}`)

  if (!cooperativa?.stripe_subscription_id) {
    // Ainda não há subscrição ativa (ex.: ninguém definiu o contacto de
    // faturação, ou o checkout ainda não foi concluído) — nada a fazer,
    // a quantidade correta é aplicada quando a subscrição for criada.
    return
  }

  // Subscrição já cancelada (por nós, no painel do Stripe ou por falta de pagamento)
  // ou que já não existe: não há nada a atualizar. Limpa o id para se poder recriar.
  const subscricao = await obterSubscricaoOuNull(cooperativa.stripe_subscription_id)
  if (subscricaoTerminada(subscricao)) {
    await limparSubscricaoCooperativa(supabase, cooperativaId)
    return
  }

  if (blocos === 0) {
    await stripe.subscriptions.cancel(cooperativa.stripe_subscription_id)
    await limparSubscricaoCooperativa(supabase, cooperativaId)
    return
  }

  const item = subscricao!.items.data[0]

  await stripe.subscriptions.update(cooperativa.stripe_subscription_id, {
    items: [{ id: item.id, quantity: blocos }],
    proration_behavior: 'create_prorations',
  })
}
