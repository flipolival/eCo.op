import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { aplicarRespostaPedido, carregarPedido } from '@/lib/pedidosCooperativa'

function obterClienteAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

/** Dados do pedido para a página de confirmação (o token é o segredo). */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.json({ error: 'Link inválido.' }, { status: 400 })

  const carregado = await carregarPedido(obterClienteAdmin(), { token })
  if (!carregado) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })

  return NextResponse.json({
    pessoa: carregado.perfil?.nome_exibicao || null,
    cooperativa: carregado.cooperativa.nome,
    estado: carregado.pedido.estado,
  })
}

/** A cooperativa (pelo link do email) confirma ou rejeita o pedido (acao: 'confirmar' | 'rejeitar'). */
export async function POST(request: NextRequest) {
  const { token, acao } = await request.json()
  if (!token || !['confirmar', 'rejeitar'].includes(acao)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()
  const carregado = await carregarPedido(supabase, { token })
  if (!carregado) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
  if (carregado.pedido.estado !== 'pendente') {
    return NextResponse.json({ error: 'Este pedido já foi respondido.' }, { status: 400 })
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const resultado = await aplicarRespostaPedido(supabase, carregado, acao, baseUrl)
  if (!resultado.ok) return NextResponse.json({ error: resultado.erro }, { status: 500 })
  return NextResponse.json({ ok: true })
}
