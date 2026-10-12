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

  type Pendente = { user_id: string; nome_exibicao: string; tipo: string; cooperativa_nome: string }
  const mapa = new Map<string, Pendente>()
  const chave = (u: string, n: string) => `${u}|${n.toLowerCase()}`
  for (const p of (data || []) as Pendente[]) mapa.set(chave(p.user_id, p.cooperativa_nome), p)

  // Quem já é membro de outra cooperativa não tem o pedido no perfil: junta os
  // pedidos de registo e os pedidos de entrada dirigidos à equipa (cooperativa sem email).
  const [{ data: registos }, { data: pedidos }] = await Promise.all([
    supabase.from('cooperativa_registos').select('user_id, nome').eq('estado', 'pendente'),
    supabase.from('cooperativa_pedidos').select('user_id, enviado_para, cooperativas(nome)').eq('estado', 'pendente').eq('enviado_para', 'apoio@ecoop-app.com'),
  ])
  const extras: { user_id: string; nome: string }[] = []
  for (const r of (registos || []) as { user_id: string; nome: string }[]) extras.push({ user_id: r.user_id, nome: r.nome })
  for (const p of (pedidos || []) as unknown as { user_id: string; cooperativas: { nome: string } | { nome: string }[] | null }[]) {
    const c = Array.isArray(p.cooperativas) ? p.cooperativas[0] : p.cooperativas
    if (c) extras.push({ user_id: p.user_id, nome: c.nome })
  }
  const novos = extras.filter((e) => !mapa.has(chave(e.user_id, e.nome)))
  if (novos.length > 0) {
    const { data: perfis } = await supabase
      .from('perfis')
      .select('user_id, nome_exibicao, tipo')
      .in('user_id', [...new Set(novos.map((e) => e.user_id))])
    const porId = new Map((perfis || []).map((p) => [p.user_id as string, p as { user_id: string; nome_exibicao: string; tipo: string }]))
    for (const e of novos) {
      const pf = porId.get(e.user_id)
      if (pf) mapa.set(chave(e.user_id, e.nome), { ...pf, cooperativa_nome: e.nome })
    }
  }

  // Pedidos de entrada em cooperativas que já têm administradores são geridos por eles.
  const { data: comAdmins } = await supabase
    .from('cooperativa_membros')
    .select('cooperativas(nome)')
    .eq('e_admin', true)
  const nomesGeridos = new Set<string>()
  for (const l of (comAdmins || []) as unknown as { cooperativas: { nome: string } | { nome: string }[] | null }[]) {
    const c = Array.isArray(l.cooperativas) ? l.cooperativas[0] : l.cooperativas
    if (c) nomesGeridos.add(c.nome.toLowerCase())
  }

  const pendentes = [...mapa.values()].filter((p) => !nomesGeridos.has(p.cooperativa_nome.toLowerCase())).sort((a, b) => a.cooperativa_nome.localeCompare(b.cooperativa_nome))
  return NextResponse.json({ pendentes })
}
