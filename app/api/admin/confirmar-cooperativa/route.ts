import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function verificarEhAdmin(supabase: ReturnType<typeof obterClienteAdmin>, userId: string) {
  const { data } = await supabase.from('perfis').select('eh_admin').eq('user_id', userId).maybeSingle()
  return !!data?.eh_admin
}

/**
 * Confirma ou rejeita (remove) o pedido de cooperativa de alguém.
 * Só pode ser usada por uma conta marcada como administradora
 * (perfis.eh_admin = true).
 */
export async function POST(request: NextRequest) {
  const { adminUserId, targetUserId, acao } = await request.json()

  if (!adminUserId || !targetUserId || !['confirmar', 'rejeitar'].includes(acao)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const ehAdmin = await verificarEhAdmin(supabase, adminUserId)
  if (!ehAdmin) {
    return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })
  }

  const { data: perfilAlvo } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_id')
    .eq('user_id', targetUserId)
    .maybeSingle()

  if (acao === 'rejeitar') {
    const { error } = await supabase
      .from('perfis')
      .update({ cooperativa_nome: null, cooperativa_confirmada: false, cooperativa_id: null, cooperativa_coberto: false })
      .eq('user_id', targetUserId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (perfilAlvo?.cooperativa_id) await recalcularSubscricaoCooperativa(perfilAlvo.cooperativa_id)
    return NextResponse.json({ ok: true })
  }

  if (!perfilAlvo?.cooperativa_nome) {
    return NextResponse.json({ error: 'Este pedido não tem nome de cooperativa.' }, { status: 400 })
  }

  // Garante que existe uma cooperativa com este nome (case-insensitive).
  const { data: existente } = await supabase
    .from('cooperativas')
    .select('id')
    .ilike('nome', perfilAlvo.cooperativa_nome)
    .maybeSingle()

  let cooperativaId = existente?.id
  if (!cooperativaId) {
    const { data: nova, error: erroNova } = await supabase
      .from('cooperativas')
      .insert({ nome: perfilAlvo.cooperativa_nome })
      .select('id')
      .single()
    if (erroNova) return NextResponse.json({ error: erroNova.message }, { status: 500 })
    cooperativaId = nova.id
  }

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_confirmada: true, cooperativa_id: cooperativaId })
    .eq('user_id', targetUserId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await recalcularSubscricaoCooperativa(cooperativaId)

  return NextResponse.json({ ok: true })
}
