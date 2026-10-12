import { NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'

/**
 * Pedidos de entrada pendentes nas cooperativas que a pessoa administra.
 * A pessoa vem da sessão.
 */
export async function GET() {
  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  // O administrador geral da eCo.op trata dos pedidos de entrada na página Admin, não no perfil das cooperativas.
  const { data: perfilAdmin } = await supabase.from('perfis').select('eh_admin').eq('user_id', user.id).maybeSingle()
  if (perfilAdmin?.eh_admin) return NextResponse.json({ ehAdmin: false, pedidos: [] })

  const { data: minhas } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id, cooperativas(nome)')
    .eq('user_id', user.id)
    .eq('e_admin', true)
  type Minha = { cooperativa_id: string; cooperativas: { nome: string } | { nome: string }[] | null }
  const nomes = new Map<string, string>()
  for (const m of (minhas || []) as unknown as Minha[]) {
    const c = Array.isArray(m.cooperativas) ? m.cooperativas[0] : m.cooperativas
    if (c) nomes.set(m.cooperativa_id, c.nome)
  }
  if (nomes.size === 0) return NextResponse.json({ ehAdmin: false, pedidos: [] })

  const { data: pedidos } = await supabase
    .from('cooperativa_pedidos')
    .select('id, user_id, cooperativa_id, criado_em')
    .in('cooperativa_id', [...nomes.keys()])
    .eq('estado', 'pendente')
    .order('criado_em', { ascending: true })

  const ids = [...new Set((pedidos || []).map((p: { user_id: string }) => p.user_id))]
  const { data: perfis } = ids.length
    ? await supabase.from('perfis').select('user_id, nome_exibicao').in('user_id', ids)
    : { data: [] as { user_id: string; nome_exibicao: string | null }[] }
  const porId = new Map((perfis || []).map((p: { user_id: string; nome_exibicao: string | null }) => [p.user_id, p.nome_exibicao]))

  return NextResponse.json({
    ehAdmin: true,
    pedidos: (pedidos || []).map((p: { id: string; user_id: string; cooperativa_id: string; criado_em: string }) => ({
      id: p.id,
      userId: p.user_id,
      pessoa: porId.get(p.user_id) || null,
      cooperativaId: p.cooperativa_id,
      cooperativa: nomes.get(p.cooperativa_id) || '',
      criadoEm: p.criado_em,
    })),
  })
}
