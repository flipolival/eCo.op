import { NextRequest, NextResponse } from 'next/server'
import { blocosDeProdutores } from '@/lib/mensalidade'
import { exigirAdmin } from '@/lib/adminSessao'

type ClienteAdmin = NonNullable<Awaited<ReturnType<typeof exigirAdmin>>['supabase']>
import { stripe } from '@/lib/stripe'

/**
 * Só para administradores: define o contacto de faturação de uma
 * cooperativa e inicia a subscrição Stripe (10€ por cada bloco de 5
 * produtores confirmados). Chamada a partir de /admin/mensalidades-cooperativas.
 * O administrador é identificado pela sessão (cookies), nunca por um id
 * enviado pelo cliente.
 */
export async function POST(request: NextRequest) {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase: admin } = autorizacao

  const { cooperativaId, emailFaturacao } = await request.json()

  if (!cooperativaId || !emailFaturacao) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  try {
    return await processar(admin, cooperativaId, emailFaturacao)
  } catch (erro: any) {
    console.error('cooperativa-checkout falhou:', erro)
    return NextResponse.json({ error: erro?.message || 'Erro ao contactar o Stripe.' }, { status: 500 })
  }
}

async function processar(admin: ClienteAdmin, cooperativaId: string, emailFaturacao: string) {
  const { data: cooperativa } = await admin
    .from('cooperativas')
    .select('id, nome, data_fim_teste, stripe_customer_id, stripe_subscription_id')
    .eq('id', cooperativaId)
    .maybeSingle()

  if (!cooperativa) {
    return NextResponse.json({ error: 'Cooperativa não encontrada.' }, { status: 404 })
  }

  if (cooperativa.stripe_subscription_id) {
    return NextResponse.json({ error: 'Esta cooperativa já tem subscrição.' }, { status: 400 })
  }

  // Ao ativar a mensalidade, a cooperativa passa a cobrir por omissão
  // todos os produtores já confirmados nesse momento — a gestão de
  // exceções (produtores que ficam de fora e passam a pagar a
  // mensalidade individual) é feita depois em /perfil/cooperativa/produtores.
  const { data: produtoresConfirmados } = await admin
    .from('cooperativa_membros')
    .select('user_id, perfis!inner(tipo)')
    .eq('cooperativa_id', cooperativaId)
    .eq('perfis.tipo', 'produtor')

  const numProdutores = produtoresConfirmados?.length || 0
  const blocos = Math.max(1, blocosDeProdutores(numProdutores))

  if (numProdutores > 0) {
    await admin
      .from('cooperativa_membros')
      .update({ coberto: true })
      .eq('cooperativa_id', cooperativaId)
      .in('user_id', (produtoresConfirmados || []).map((p) => p.user_id))
  }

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
    line_items: [{ price: process.env.STRIPE_PRICE_ID_COOPERATIVA!, quantity: blocos }],
    subscription_data: {
      trial_end: trialEndUnix > agoraUnix + 60 ? trialEndUnix : undefined,
      metadata: { tipo: 'cooperativa', cooperativa_id: cooperativaId },
    },
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin/mensalidades-cooperativas?mensalidade=ok`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin/mensalidades-cooperativas?mensalidade=cancelado`,
  })

  return NextResponse.json({ url: sessao.url })
}
