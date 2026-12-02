import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { obterSubscricaoOuNull, subscricaoTerminada } from '@/lib/mensalidade'
import { criarClienteServico } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { stripe } from '@/lib/stripe'
import { urlBaseDoPedido } from '@/lib/urlBase'

/**
 * Cria uma sessão de checkout Stripe para a mensalidade individual
 * (produtor ou negócio fora de uma cooperativa confirmada). O fim
 * do período de teste já gravado em mensalidades.data_fim_teste é
 * respeitado mesmo que a pessoa só subscreva mais tarde.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
  }

  try {
    return await processar(user, urlBaseDoPedido(request))
  } catch (erro) {
    console.error('mensalidade checkout falhou:', erro)
    return NextResponse.json({ error: 'Erro ao contactar o Stripe.' }, { status: 500 })
  }
}

async function processar(user: { id: string; email?: string }, urlBase: string) {
  const admin = criarClienteServico()

  const { data: mensalidade } = await admin
    .from('mensalidades')
    .select('tipo, estado, data_fim_teste, stripe_customer_id, stripe_subscription_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!mensalidade) {
    return NextResponse.json({ error: 'Esta conta não tem mensalidade (só produtores e negócios pagam).' }, { status: 400 })
  }

  if (mensalidade.estado === 'ativa') {
    return NextResponse.json({ error: 'Já tens uma subscrição ativa.' }, { status: 400 })
  }

  // Cada pedido pode chamar o Stripe várias vezes: limita por pessoa (falha fechado).
  if (!(await dentroDoLimite(admin, `checkout-mensalidade:${user.id}`, 20, 3600, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }

  // Não abre um segundo checkout se já existe uma subscrição que não esteja
  // cancelada (por exemplo, com o pagamento em atraso). O estado guardado pode
  // estar desatualizado (o webhook pode demorar), por isso confirma-se no Stripe:
  // a subscrição guardada e qualquer outra do mesmo cliente.
  const aVerificar = new Map<string, Parameters<typeof subscricaoTerminada>[0]>()
  if (mensalidade.stripe_subscription_id && mensalidade.estado !== 'cancelada') {
    aVerificar.set(mensalidade.stripe_subscription_id, await obterSubscricaoOuNull(mensalidade.stripe_subscription_id))
  }
  if (mensalidade.stripe_customer_id) {
    const doCliente = await stripe.subscriptions.list({ customer: mensalidade.stripe_customer_id, status: 'all', limit: 100 })
    for (const s of doCliente.data) aVerificar.set(s.id, s)
  }
  if ([...aVerificar.values()].some((s) => !subscricaoTerminada(s))) {
    return NextResponse.json(
      { error: 'Já tens uma subscrição. Se o pagamento está em atraso, regulariza-o pelo link da fatura que recebeste por email ou contacta o apoio.' },
      { status: 400 }
    )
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

  // Só um checkout aberto de cada vez: expira os anteriores, para não se poderem
  // concluir dois e ficar com duas subscrições.
  const abertas = await stripe.checkout.sessions.list({ customer: stripeCustomerId, status: 'open', limit: 100 })
  for (const aberta of abertas.data) await stripe.checkout.sessions.expire(aberta.id)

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
    success_url: `${urlBase}/perfil?mensalidade=ok`,
    cancel_url: `${urlBase}/perfil?mensalidade=cancelado`,
  })

  return NextResponse.json({ url: sessao.url })
}
