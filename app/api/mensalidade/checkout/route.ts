import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { obterClienteAdmin } from '@/lib/mensalidade'
import { stripe } from '@/lib/stripe'
import { mensagemDeErro } from '@/lib/erros'

/**
 * Cria uma sessão de checkout Stripe para a mensalidade individual
 * (produtor ou negócio fora de uma cooperativa confirmada). O fim
 * do período de teste já gravado em mensalidades.data_fim_teste é
 * respeitado mesmo que a pessoa só subscreva mais tarde.
 */
export async function POST(_request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
  }

  try {
    return await processar(user)
  } catch (erro) {
    console.error('mensalidade checkout falhou:', erro)
    return NextResponse.json({ error: mensagemDeErro(erro, 'Erro ao contactar o Stripe.') }, { status: 500 })
  }
}

async function processar(user: { id: string; email?: string }) {
  const admin = obterClienteAdmin()

  const { data: mensalidade } = await admin
    .from('mensalidades')
    .select('tipo, estado, data_fim_teste, stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!mensalidade) {
    return NextResponse.json({ error: 'Esta conta não tem mensalidade (só produtores e negócios pagam).' }, { status: 400 })
  }

  if (mensalidade.estado === 'ativa') {
    return NextResponse.json({ error: 'Já tens uma subscrição ativa.' }, { status: 400 })
  }

  let stripeCustomerId = mensalidade.stripe_customer_id

  if (!stripeCustomerId) {
    const cliente = await stripe.customers.create({
      email: user.email || undefined,
      metadata: { user_id: user.id },
    })
    stripeCustomerId = cliente.id
    await admin.from('mensalidades').update({ stripe_customer_id: stripeCustomerId }).eq('user_id', user.id)
  }

  const trialEnd = new Date(mensalidade.data_fim_teste)
  const trialEndUnix = Math.floor(trialEnd.getTime() / 1000)
  const agoraUnix = Math.floor(Date.now() / 1000)

  const sessao = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: stripeCustomerId,
    line_items: [{ price: process.env.STRIPE_PRICE_ID_MENSALIDADE!, quantity: 1 }],
    subscription_data: {
      // Stripe exige que trial_end seja no futuro; se o teste já
      // acabou, a subscrição arranca a cobrar de imediato.
      trial_end: trialEndUnix > agoraUnix + 60 ? trialEndUnix : undefined,
      metadata: { tipo: 'individual', user_id: user.id },
    },
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/perfil?mensalidade=ok`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/perfil?mensalidade=cancelado`,
  })

  return NextResponse.json({ url: sessao.url })
}
