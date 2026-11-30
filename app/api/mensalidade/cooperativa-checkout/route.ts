import { NextRequest, NextResponse } from 'next/server'
import { obterClienteAdmin, blocosDeProdutores } from '@/lib/mensalidade'
import { stripe } from '@/lib/stripe'

/**
 * Só para administradores: define o contacto de faturação de uma
 * cooperativa e inicia a subscrição Stripe (10€ por cada bloco de 5
 * produtores confirmados). Chamada a partir de /admin/mensalidades-cooperativas.
 */
export async function POST(request: NextRequest) {
  const { adminUserId, cooperativaId, emailFaturacao } = await request.json()

  if (!adminUserId || !cooperativaId || !emailFaturacao) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  try {
    return await processar(adminUserId, cooperativaId, emailFaturacao)
  } catch (erro: any) {
    console.error('cooperativa-checkout falhou:', erro)
    return NextResponse.json({ error: erro?.message || 'Erro ao contactar o Stripe.' }, { status: 500 })
  }
}

async function processar(adminUserId: string, cooperativaId: string, emailFaturacao: string) {
  const admin = obterClienteAdmin()

  const { data: perfilAdmin } = await admin.from('perfis').select('eh_admin').eq('user_id', adminUserId).maybeSingle()
  if (!perfilAdmin?.eh_admin) {
    return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })
  }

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
    success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin/mensalidades-cooperativas?mensalidade=ok`,
    cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/admin/mensalidades-cooperativas?mensalidade=cancelado`,
  })

  return NextResponse.json({ url: sessao.url })
}
