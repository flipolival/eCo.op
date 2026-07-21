import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const { codigo } = await request.json()

  if (!codigo || !codigo.trim()) {
    return NextResponse.json({ valido: false, motivo: 'Escreve um código de convite.' })
  }

  const supabase = obterClienteAdmin()
  const { data } = await supabase
    .from('convites')
    .select('id, usado_por')
    .eq('codigo', codigo.trim().toUpperCase())
    .maybeSingle()

  if (!data) {
    return NextResponse.json({ valido: false, motivo: 'Código de convite inválido.' })
  }
  if (data.usado_por) {
    return NextResponse.json({ valido: false, motivo: 'Este código de convite já foi usado.' })
  }

  return NextResponse.json({ valido: true })
}
