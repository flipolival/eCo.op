import Stripe from 'stripe'

// Cliente Stripe usado só para cobrar a mensalidade de produtores/
// negócios (nunca para as vendas entre produtor e cliente, que
// continuam a ser combinadas fora da plataforma).
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-06-20',
})
