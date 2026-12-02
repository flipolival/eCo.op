import { NextRequest, NextResponse } from 'next/server'
import { blocosDeProdutores, limparSubscricaoCooperativa, obterSubscricaoOuNull, subscricaoTerminada } from '@/lib/mensalidade'
import { criarClienteServico } from '@/lib/sessao'
import { stripe } from '@/lib/stripe'
import { exigirAdmin } from '@/lib/adminSessao'
import { urlBaseDoPedido } from '@/lib/urlBase'

/**
 * Só para administradores: define o contacto de faturação de uma
 * cooperativa e inicia a subscrição Stripe (10€ por cada bloco de 5
 * produtores confirmados). Chamada a partir de /admin/mensalidades-cooperativas.
 */
export async function POST(request: NextRequest) {
  // O administrador é identificado pela sessão (nunca por um id enviado pelo cliente).
  const sessao = await exigirAdmin()
  if (sessao.erro) return sessao.erro

  const { cooperativaId, emailFaturacao } = await request.json()

  if (!cooperativaId || typeof emailFaturacao !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFaturacao.trim())) {
    return NextResponse.json({ error: 'Dados em falta ou email inválido.' }, { status: 400 })
  }

  try {
    return await processar(cooperativaId, emailFaturacao.trim(), urlBaseDoPedido(request))
  } catch (erro) {
    console.error('cooperativa-checkout falhou:', erro)
    return NextResponse.json({ error: 'Erro ao contactar o Stripe.' }, { status: 500 })
  }
}

async function processar(cooperativaId: string, emailFaturacao: string, urlBase: string) {
  const admin = criarClienteServico()

  const { data: cooperativa } = await admin
    .from('cooperativas')
    .select('id, nome, data_fim_teste, stripe_customer_id, stripe_subscription_id')
    .eq('id', cooperativaId)
    .maybeSingle()

  if (!cooperativa) {
    return NextResponse.json({ error: 'Cooperativa não encontrada.' }, { status: 404 })
  }

  if (cooperativa.stripe_subscription_id) {
    // Uma subscrição cancelada (ou que já não existe) não conta: limpa-se e deixa-se criar outra.
    const existente = await obterSubscricaoOuNull(cooperativa.stripe_subscription_id)
    if (!subscricaoTerminada(existente)) {
      return NextResponse.json({ error: 'Esta cooperativa já tem subscrição.' }, { status: 400 })
    }
    await limparSubscricaoCooperativa(admin, cooperativaId)
  }

  if (!process.env.STRIPE_PRICE_ID_COOPERATIVA) {
    return NextResponse.json({ error: 'STRIPE_PRICE_ID_COOPERATIVA não está configurado.' }, { status: 500 })
  }

  // Ao ativar a mensalidade, a cooperativa passa a cobrir por omissão
  // todos os produtores já confirmados — a gestão de exceções (produtores
  // que ficam de fora e passam a pagar a mensalidade individual) é feita
  // depois em /perfil/cooperativa/produtores. A marcação "coberto" só é
  // gravada quando o Stripe confirma a subscrição (ver webhook, evento
  // checkout.session.completed), para não deixar estado inconsistente se
  // o pagamento falhar ou for cancelado.
  const { data: produtoresConfirmados } = await admin
    .from('cooperativa_membros')
    .select('user_id, perfis!inner(tipo)')
    .eq('cooperativa_id', cooperativaId)
    .eq('perfis.tipo', 'produtor')

  const numProdutores = produtoresConfirmados?.length || 0
  const blocos = Math.max(1, blocosDeProdutores(numProdutores))

  let stripeCustomerId = cooperativa.stripe_customer_id
  if (!stripeCustomerId) {
    const cliente = await stripe.customers.create({
      email: emailFaturacao,
      name: cooperativa.nome,
      metadata: { cooperativa_id: cooperativa.id },
    })
    stripeCustomerId = cliente.id
  }

  await admin.from('cooperativas')
    .update({ email_faturacao: emailFaturacao, stripe_customer_id: stripeCustomerId })
    .eq('id', cooperativaId)

  const trialEnd = new Date(cooperativa.data_fim_teste)
  const trialEndUnix = Math.floor(trialEnd.getTime() / 1000)
  const agoraUnix = Math.floor(Date.now() / 1000)

  const sessao = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: stripeCustomerId,
    line_items: [{ price: process.env.STRIPE_PRICE_ID_COOPERATIVA, quantity: blocos }],
    subscription_data: {
      trial_end: trialEndUnix > agoraUnix + 60 ? trialEndUnix : undefined,
      metadata: { tipo: 'cooperativa', cooperativa_id: cooperativaId },
    },
    success_url: `${urlBase}/admin/mensalidades-cooperativas?mensalidade=ok`,
    cancel_url: `${urlBase}/admin/mensalidades-cooperativas?mensalidade=cancelado`,
  })

  return NextResponse.json({ url: sessao.url })
}
