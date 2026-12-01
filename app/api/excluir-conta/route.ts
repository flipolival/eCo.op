import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

function codigoStripe(erro: unknown): string | undefined {
  return (erro as { code?: string } | null)?.code
}

/**
 * Cancela uma subscrição Stripe. Se já não existir ou já estiver cancelada,
 * conta como sucesso. Qualquer outro erro é propagado.
 */
async function cancelarSubscricao(id: string) {
  try {
    await stripe.subscriptions.cancel(id)
  } catch (erro) {
    if (codigoStripe(erro) === 'resource_missing') return
    // Se o cancelamento falhou mas a subscrição já está cancelada, está tudo bem.
    try {
      const atual = await stripe.subscriptions.retrieve(id)
      if (atual.status === 'canceled') return
    } catch (erro2) {
      if (codigoStripe(erro2) === 'resource_missing') return
    }
    throw erro
  }
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
  }

  const token = authHeader.replace('Bearer ', '')

  // Cliente "normal" só para confirmar quem é o utilizador a partir do token
  const supabaseVerificacao = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data: userData, error: userError } = await supabaseVerificacao.auth.getUser(token)

  if (userError || !userData.user) {
    return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 })
  }

  // Cliente com privilégios de administrador, só usado no servidor,
  // nunca exposto ao browser.
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const userId = userData.user.id

  // 1. Cancela a cobrança ANTES de apagar a conta. Se o cancelamento falhar,
  //    a conta fica intacta e a pessoa pode tentar de novo; se apagássemos
  //    primeiro, a subscrição ficava a cobrar sem conta associada e sem
  //    forma de a encontrar.
  const { data: mensalidade } = await supabaseAdmin
    .from('mensalidades')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('user_id', userId)
    .maybeSingle()

  try {
    const subscricoes = new Set<string>()
    if (mensalidade?.stripe_subscription_id) subscricoes.add(mensalidade.stripe_subscription_id)

    // Apanha também subscrições que o Stripe já criou mas que o webhook ainda
    // não gravou na base de dados (checkout concluído há segundos).
    if (mensalidade?.stripe_customer_id) {
      const lista = await stripe.subscriptions.list({
        customer: mensalidade.stripe_customer_id,
        status: 'all',
        limit: 100,
      })
      for (const s of lista.data) {
        if (s.status !== 'canceled' && s.status !== 'incomplete_expired') subscricoes.add(s.id)
      }
    }

    for (const id of subscricoes) await cancelarSubscricao(id)
  } catch (erro) {
    console.error('Excluir conta: não foi possível cancelar a subscrição Stripe:', erro)
    return NextResponse.json(
      { error: 'Não foi possível cancelar a tua mensalidade. A conta não foi apagada; tenta outra vez daqui a pouco.' },
      { status: 502 }
    )
  }

  // Cooperativas de que é membro: o plano de cada uma cobra por blocos de
  // produtores cobertos, que muda quando esta conta desaparece.
  const { data: pertencas } = await supabaseAdmin
    .from('cooperativa_membros')
    .select('cooperativa_id')
    .eq('user_id', userId)

  // 2. Apaga a conta.
  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId)

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 })
  }

  // Como as tabelas produtores, perfis, forum_topicos e forum_respostas têm
  // "on delete cascade" associado ao user_id/autor_id, os dados relacionados
  // são apagados automaticamente pela base de dados.

  // 3. Reajusta as subscrições das cooperativas de que era membro. A conta já
  //    foi apagada, por isso um erro aqui não pode falhar o pedido.
  for (const p of pertencas || []) {
    try {
      await recalcularSubscricaoCooperativa(p.cooperativa_id)
    } catch (erro) {
      console.error('Excluir conta: não foi possível recalcular a subscrição da cooperativa', p.cooperativa_id, erro)
    }
  }

  return NextResponse.json({ success: true })
}
