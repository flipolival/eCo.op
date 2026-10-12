import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { normalizarNomeCooperativa } from '@/lib/nomeCooperativa'
import { idsAdministradoresGerais } from '@/lib/pedidosCooperativa'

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

  // A administração geral recebe:
  //  1) pedidos de registo de cooperativas novas;
  //  2) pedidos de entrada em cooperativas que ainda NÃO têm administradores.
  // Nas cooperativas com administradores, são eles que confirmam a pertença.
  type Pendente = { user_id: string; nome_exibicao: string; tipo: string; cooperativa_nome: string }
  const mapa = new Map<string, { user_id: string; cooperativa_nome: string }>()
  const chave = (u: string, n: string) => `${u}|${normalizarNomeCooperativa(n)}`

  const { data: registos, error } = await supabase
    .from('cooperativa_registos')
    .select('user_id, nome')
    .eq('estado', 'pendente')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  for (const r of (registos || []) as { user_id: string; nome: string }[]) {
    mapa.set(chave(r.user_id, r.nome), { user_id: r.user_id, cooperativa_nome: r.nome })
  }

  const [{ data: cooperativas }, { data: linhasAdmin }] = await Promise.all([
    supabase.from('cooperativas').select('id, nome'),
    supabase.from('cooperativa_membros').select('cooperativa_id, user_id').eq('e_admin', true),
  ])
  // Administradores gerais não contam como administradores da cooperativa: os pedidos de
  // entrada de uma cooperativa em que só eles administram aparecem aqui, na página Admin.
  const gerais = await idsAdministradoresGerais(supabase, [...new Set((linhasAdmin || []).map((l: { user_id: string }) => l.user_id))])
  const comAdmins = new Set(
    (linhasAdmin || []).filter((l: { user_id: string }) => !gerais.has(l.user_id)).map((l: { cooperativa_id: string }) => l.cooperativa_id)
  )
  const semAdmins = ((cooperativas || []) as { id: string; nome: string }[]).filter((c) => !comAdmins.has(c.id))
  const idsSemAdmins = new Set(semAdmins.map((c) => c.id))
  const nomesSemAdmins = new Set(semAdmins.map((c) => normalizarNomeCooperativa(c.nome)))

  const { data: pedidos } = await supabase
    .from('cooperativa_pedidos')
    .select('user_id, cooperativa_id, cooperativas(nome)')
    .eq('estado', 'pendente')
  type PedidoLinha = { user_id: string; cooperativa_id: string; cooperativas: { nome: string } | { nome: string }[] | null }
  for (const p of (pedidos || []) as unknown as PedidoLinha[]) {
    if (!idsSemAdmins.has(p.cooperativa_id)) continue
    const c = Array.isArray(p.cooperativas) ? p.cooperativas[0] : p.cooperativas
    if (c) mapa.set(chave(p.user_id, c.nome), { user_id: p.user_id, cooperativa_nome: c.nome })
  }

  // Pedido guardado no perfil (por quem ainda não tinha nenhuma cooperativa), só se for
  // para uma cooperativa que existe e ainda não tem administradores.
  const { data: perfisPendentes } = await supabase
    .from('perfis')
    .select('user_id, cooperativa_nome')
    .not('cooperativa_nome', 'is', null)
    .eq('cooperativa_confirmada', false)
  for (const p of (perfisPendentes || []) as { user_id: string; cooperativa_nome: string }[]) {
    if (nomesSemAdmins.has(normalizarNomeCooperativa(p.cooperativa_nome))) {
      mapa.set(chave(p.user_id, p.cooperativa_nome), { user_id: p.user_id, cooperativa_nome: p.cooperativa_nome })
    }
  }

  const ids = [...new Set([...mapa.values()].map((e) => e.user_id))]
  const { data: perfis } = ids.length
    ? await supabase.from('perfis').select('user_id, nome_exibicao, tipo').in('user_id', ids)
    : { data: [] as { user_id: string; nome_exibicao: string; tipo: string }[] }
  const porId = new Map((perfis || []).map((p: { user_id: string; nome_exibicao: string; tipo: string }) => [p.user_id, p]))

  const pendentes: Pendente[] = []
  for (const e of mapa.values()) {
    const pf = porId.get(e.user_id)
    if (pf) pendentes.push({ user_id: e.user_id, nome_exibicao: pf.nome_exibicao, tipo: pf.tipo, cooperativa_nome: e.cooperativa_nome })
  }
  pendentes.sort((a, b) => a.cooperativa_nome.localeCompare(b.cooperativa_nome))

  return NextResponse.json({ pendentes })
}
