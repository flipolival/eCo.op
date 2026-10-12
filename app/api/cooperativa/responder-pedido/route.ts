import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { aplicarRespostaPedido, carregarPedido, ehAdministrador } from '@/lib/pedidosCooperativa'

/**
 * Um administrador da cooperativa confirma ou rejeita um pedido de entrada
 * (acao: 'confirmar' | 'rejeitar'). A pessoa vem da sessão.
 */
export async function POST(request: NextRequest) {
  const { pedidoId, acao } = await request.json()
  if (!pedidoId || !['confirmar', 'rejeitar'].includes(acao)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  const carregado = await carregarPedido(supabase, { id: pedidoId })
  if (!carregado) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 })
  if (carregado.pedido.estado !== 'pendente') {
    return NextResponse.json({ error: 'Este pedido já foi respondido.' }, { status: 400 })
  }
  if (!(await ehAdministrador(supabase, user.id, carregado.cooperativa.id))) {
    return NextResponse.json({ error: 'Só os administradores da cooperativa podem responder a pedidos de entrada.' }, { status: 403 })
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
  const resultado = await aplicarRespostaPedido(supabase, carregado, acao, baseUrl)
  if (!resultado.ok) return NextResponse.json({ error: resultado.erro }, { status: 500 })
  return NextResponse.json({ ok: true })
}
