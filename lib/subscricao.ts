import type Stripe from 'stripe'

export type EstadoMensalidade = 'ativa' | 'atrasada' | 'cancelada'

// 10€ por cada bloco de 5 produtores confirmados na cooperativa.
export function blocosDeProdutores(numProdutores: number) {
  return Math.ceil(numProdutores / 5)
}

/** Estado da app para cada estado de subscrição do Stripe (null = não alterar). */
export function estadoDaSubscricao(status: Stripe.Subscription.Status): EstadoMensalidade | null {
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
