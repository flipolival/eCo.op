import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const { codigo, userId } = await request.json()

  if (!codigo || !userId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  // Só marca como usado se ainda estiver livre — evita que duas pessoas
  // consigam usar o mesmo código em simultâneo (condição de corrida).
  const { data, error } = await supabase
    .from('convites')
    .update({ usado_por: userId, usado_em: new Date().toISOString() })
    .eq('codigo', codigo.trim().toUpperCase())
    .is('usado_por', null)
    .select('id')
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: 'Não foi possível validar o convite (pode já ter sido usado).' }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
