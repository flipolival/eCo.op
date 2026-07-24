import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function GET(request: NextRequest) {
  const adminUserId = request.nextUrl.searchParams.get('adminUserId')
  if (!adminUserId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const { data: admin } = await supabase.from('perfis').select('eh_admin').eq('user_id', adminUserId).maybeSingle()
  if (!admin?.eh_admin) {
    return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })
  }

  const { data, error } = await supabase
    .from('perfis')
    .select('user_id, nome_exibicao, tipo, cooperativa_nome')
    .not('cooperativa_nome', 'is', null)
    .eq('cooperativa_confirmada', false)
    .order('cooperativa_nome')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ pendentes: data || [] })
}
