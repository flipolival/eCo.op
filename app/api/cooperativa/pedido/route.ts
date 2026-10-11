import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

function obterClienteAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

async function notificar(baseUrl: string, userId: string, tipo: string, titulo: string, mensagem: string) {
  try {
    await fetch(`${baseUrl}/api/notificar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, tipo, titulo, mensagem, link: '/perfil/cooperativa' }),
    })
  } catch {
    // Falha silenciosa: a notificação não deve bloquear a resposta da cooperativa.
  }
}

async function carregarPedido(token: string) {
  const supabase = obterClienteAdmin()
  const { data: pedido } = await supabase
    .from('cooperativa_pedidos')
    .select('id, user_id, cooperativa_id, estado')
    .eq('token', token)
    .maybeSingle()
  if (!pedido) return { supabase, pedido: null }

  const [{ data: cooperativa }, { data: perfil }] = await Promise.all([
    supabase.from('cooperativas').select('id, nome').eq('id', pedido.cooperativa_id).maybeSingle(),
    supabase.from('perfis').select('nome_exibicao, cooperativa_nome, cooperativa_confirmada').eq('user_id', pedido.user_id).maybeSingle(),
  ])
  return { supabase, pedido, cooperativa, perfil }
}

/** Dados do pedido para a página de confirmação (o token é o segredo). */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.json({ error: 'Link inválido.' }, { status: 400 })

  const { pedido, cooperativa, perfil } = await carregarPedido(token)
  if (!pedido || !cooperativa) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })

  return NextResponse.json({
    pessoa: perfil?.nome_exibicao || null,
    cooperativa: cooperativa.nome,
    estado: pedido.estado,
  })
}

/** A cooperativa confirma ou rejeita o pedido (acao: 'confirmar' | 'rejeitar'). */
export async function POST(request: NextRequest) {
  const { token, acao } = await request.json()
  if (!token || !['confirmar', 'rejeitar'].includes(acao)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const { supabase, pedido, cooperativa, perfil } = await carregarPedido(token)
  if (!pedido || !cooperativa) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
  if (pedido.estado !== 'pendente') {
    return NextResponse.json({ error: 'Este pedido já foi respondido.' }, { status: 400 })
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const agora = new Date().toISOString()

  // Se entretanto o perfil mudou de cooperativa ou já foi confirmado (por exemplo por um administrador), o pedido já não vale.
  const aindaPendente =
    perfil && !perfil.cooperativa_confirmada && perfil.cooperativa_nome?.toLowerCase() === cooperativa.nome.toLowerCase()

  if (acao === 'rejeitar') {
    await supabase.from('cooperativa_pedidos').update({ estado: 'rejeitado', respondido_em: agora }).eq('id', pedido.id)
    if (aindaPendente) {
      await supabase
        .from('perfis')
        .update({ cooperativa_nome: null, cooperativa_confirmada: false, cooperativa_id: null, cooperativa_coberto: false })
        .eq('user_id', pedido.user_id)
      await notificar(
        baseUrl,
        pedido.user_id,
        'cooperativa_rejeitada',
        'O teu pedido de entrada na cooperativa não foi confirmado',
        `A cooperativa "${cooperativa.nome}" não confirmou o teu pedido. Se achas que é um engano, contacta diretamente a cooperativa.`
      )
    }
    return NextResponse.json({ ok: true })
  }

  if (!aindaPendente) {
    await supabase.from('cooperativa_pedidos').update({ estado: 'rejeitado', respondido_em: agora }).eq('id', pedido.id)
    return NextResponse.json({ error: 'Este pedido já não está ativo.' }, { status: 400 })
  }

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_confirmada: true, cooperativa_id: cooperativa.id })
    .eq('user_id', pedido.user_id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await supabase.from('cooperativa_pedidos').update({ estado: 'confirmado', respondido_em: agora }).eq('id', pedido.id)
  await recalcularSubscricaoCooperativa(cooperativa.id)
  await notificar(
    baseUrl,
    pedido.user_id,
    'cooperativa_confirmada',
    'A tua pertença à cooperativa foi confirmada!',
    `A cooperativa "${cooperativa.nome}" confirmou a tua entrada. Já tens acesso às vantagens associadas.`
  )

  return NextResponse.json({ ok: true })
}
