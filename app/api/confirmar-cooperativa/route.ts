import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Confirma que outra pessoa (targetUserId) faz mesmo parte da mesma
 * cooperativa — só pode fazê-lo quem já for um membro confirmado
 * dessa mesma cooperativa (verificado aqui no servidor, com a
 * service role, para não depender de políticas de RLS complexas
 * para "confirmar a linha de outra pessoa").
 */
export async function POST(request: NextRequest) {
  const { confirmadorUserId, targetUserId } = await request.json()

  if (!confirmadorUserId || !targetUserId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const { data: confirmador } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', confirmadorUserId)
    .maybeSingle()

  const { data: alvo } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', targetUserId)
    .maybeSingle()

  if (!confirmador?.cooperativa_confirmada || !confirmador.cooperativa_nome) {
    return NextResponse.json({ error: 'Só um membro já confirmado de uma cooperativa pode confirmar outros.' }, { status: 403 })
  }
  if (!alvo?.cooperativa_nome || alvo.cooperativa_nome.toLowerCase() !== confirmador.cooperativa_nome.toLowerCase()) {
    return NextResponse.json({ error: 'Essa pessoa não indicou a mesma cooperativa.' }, { status: 400 })
  }
  if (alvo.cooperativa_confirmada) {
    return NextResponse.json({ error: 'Essa pessoa já está confirmada.' }, { status: 400 })
  }

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_confirmada: true, cooperativa_confirmada_por: confirmadorUserId })
    .eq('user_id', targetUserId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
