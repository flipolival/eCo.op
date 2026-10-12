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

  // A administração geral só recebe pedidos de registo de cooperativas novas.
  // Os pedidos de entrada numa cooperativa são geridos pelos administradores dessa cooperativa.
  const { data: registos, error } = await supabase
    .from('cooperativa_registos')
    .select('user_id, nome')
    .eq('estado', 'pendente')
    .order('nome')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  type Pendente = { user_id: string; nome_exibicao: string; tipo: string; cooperativa_nome: string }
  const ids = [...new Set((registos || []).map((r: { user_id: string }) => r.user_id))]
  const { data: perfis } = ids.length
    ? await supabase.from('perfis').select('user_id, nome_exibicao, tipo').in('user_id', ids)
    : { data: [] as { user_id: string; nome_exibicao: string; tipo: string }[] }
  const porId = new Map((perfis || []).map((p: { user_id: string; nome_exibicao: string; tipo: string }) => [p.user_id, p]))

  const pendentes: Pendente[] = []
  for (const r of (registos || []) as { user_id: string; nome: string }[]) {
    const pf = porId.get(r.user_id)
    if (pf) pendentes.push({ user_id: r.user_id, nome_exibicao: pf.nome_exibicao, tipo: pf.tipo, cooperativa_nome: r.nome })
  }

  return NextResponse.json({ pendentes })
}
