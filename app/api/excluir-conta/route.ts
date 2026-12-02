import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { erroServidor } from '@/lib/erroServidor'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { stripe } from '@/lib/stripe'
import { removerFicheirosDaConta } from '@/lib/storageFicheiros'
import { obterSubscricaoOuNull, recalcularSubscricaoCooperativa, subscricaoTerminada } from '@/lib/mensalidade'

/**
 * Cancela, no Stripe, tudo o que ainda pode cobrar a esta pessoa: as subscrições
 * individuais (a guardada na base de dados e qualquer outra do mesmo cliente,
 * por exemplo duplicadas) e os checkouts por concluir (senão um checkout aberto
 * podia criar uma subscrição depois de a conta ter sido apagada).
 * Se algo falhar, lança: a conta não é apagada, para a cobrança não ficar sem dono.
 */
async function cancelarCobrancaStripe(admin: SupabaseClient, userId: string) {
  const { data: mensalidade, error } = await admin
    .from('mensalidades')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível ler a mensalidade: ${error.message}`)
  if (!mensalidade) return

  const subscricoes = new Map<string, Stripe.Subscription | null>()
  if (mensalidade.stripe_subscription_id) {
    subscricoes.set(mensalidade.stripe_subscription_id, await obterSubscricaoOuNull(mensalidade.stripe_subscription_id))
  }

  if (mensalidade.stripe_customer_id) {
    const lista = await stripe.subscriptions.list({ customer: mensalidade.stripe_customer_id, status: 'all', limit: 100 })
    for (const s of lista.data) subscricoes.set(s.id, s)

    const abertas = await stripe.checkout.sessions.list({ customer: mensalidade.stripe_customer_id, status: 'open', limit: 100 })
    for (const sessao of abertas.data) await stripe.checkout.sessions.expire(sessao.id)
  }

  for (const [id, subscricao] of subscricoes) {
    if (subscricaoTerminada(subscricao)) continue
    await stripe.subscriptions.cancel(id)
  }
}

/**
 * Elimina a conta de quem tem sessão. Exige o token da sessão E a palavra-passe
 * atual (um token roubado não chega), está limitada por pessoa, e cancela a
 * cobrança no Stripe ANTES de apagar o utilizador.
 */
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
  const user = userData.user

  const corpo = await req.json().catch(() => null)
  const password = typeof corpo?.password === 'string' ? corpo.password : ''
  if (!password || password.length > 200) {
    return NextResponse.json({ error: 'Confirma a tua palavra-passe para eliminar a conta.' }, { status: 400 })
  }

  // Cliente com privilégios de administrador, só usado no servidor,
  // nunca exposto ao browser.
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Limite por pessoa, antes de testar a palavra-passe (também trava tentativas
  // de a adivinhar com um token roubado). Falha fechado.
  if (!(await dentroDoLimite(supabaseAdmin, `excluir-conta:${user.id}`, 5, 3600, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tenta outra vez mais tarde.' }, { status: 429 })
  }

  // Reautenticação: confirma a palavra-passe com um cliente à parte, sem guardar sessão.
  if (!user.email) {
    return NextResponse.json({ error: 'Esta conta não tem email associado; contacta o apoio para a eliminar.' }, { status: 400 })
  }
  const supabaseReautenticacao = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
  const { data: reautenticado, error: erroPassword } = await supabaseReautenticacao.auth.signInWithPassword({
    email: user.email,
    password,
  })
  if (erroPassword || reautenticado.user?.id !== user.id) {
    return NextResponse.json({ error: 'Palavra-passe incorreta.' }, { status: 403 })
  }

  // Cooperativas em que esta pessoa conta como produtor coberto: o número de
  // blocos faturados muda quando ela sai, por isso recalcula-se no fim.
  const { data: coberturas } = await supabaseAdmin
    .from('cooperativa_membros')
    .select('cooperativa_id')
    .eq('user_id', user.id)
    .eq('coberto', true)
  const cooperativasAfetadas = (coberturas ?? []).map((c: { cooperativa_id: string }) => c.cooperativa_id)

  try {
    await cancelarCobrancaStripe(supabaseAdmin, user.id)
  } catch (erro) {
    return erroServidor(
      'excluir-conta',
      erro,
      'Não foi possível cancelar a tua subscrição. A conta não foi eliminada; tenta outra vez daqui a pouco.',
      502
    )
  }

  // RGPD: apaga os ficheiros que esta pessoa enviou (foto de perfil, fotos de serviços,
  // produtos e artigos, anexos do fórum) ANTES de apagar a conta — depois já não se
  // sabe de que produtor eram as fotos dos produtos. Se falhar, a conta não é apagada
  // (não ficam ficheiros sem dono); tentar de novo é seguro.
  try {
    await removerFicheirosDaConta(supabaseAdmin, user.id)
  } catch (erro) {
    return erroServidor(
      'excluir-conta',
      erro,
      'Não foi possível apagar os teus ficheiros. A conta não foi eliminada; tenta outra vez daqui a pouco.',
      500
    )
  }

  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(user.id)

  if (deleteError) {
    return erroServidor('excluir-conta', deleteError, 'Não foi possível excluir a conta.', 500)
  }

  // Como as tabelas produtores, perfis, forum_topicos e forum_respostas têm
  // "on delete cascade" associado ao user_id/autor_id, os dados relacionados
  // são apagados automaticamente pela base de dados; os ficheiros já foram
  // apagados acima.

  for (const cooperativaId of cooperativasAfetadas) {
    try {
      await recalcularSubscricaoCooperativa(cooperativaId)
    } catch (erro) {
      // A conta já foi apagada: não se falha o pedido. Fica registado e a
      // quantidade corrige-se no próximo recálculo dessa cooperativa.
      console.error('[excluir-conta] não foi possível recalcular a subscrição da cooperativa', cooperativaId, erro)
    }
  }

  return NextResponse.json({ success: true })
}
