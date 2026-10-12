import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'

/**
 * O fundador da cooperativa (quem a registou) ou um administrador da eCo.op
 * nomeia outro membro como administrador; só o administrador geral o destitui. O fundador é sempre
 * administrador. A pessoa vem da sessão.
 */
export async function POST(request: NextRequest) {
  const { cooperativaId, userId, eAdmin } = await request.json()
  if (!cooperativaId || !userId || typeof eAdmin !== 'boolean') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  const { data: cooperativa } = await supabase.from('cooperativas').select('criado_por').eq('id', cooperativaId).maybeSingle()
  if (!cooperativa) return NextResponse.json({ error: 'Cooperativa não encontrada.' }, { status: 404 })
  const { data: perfilAdmin } = await supabase.from('perfis').select('eh_admin').eq('user_id', user.id).maybeSingle()
  // Nomear: o fundador ou o administrador geral. Destituir: só o administrador geral.
  if (!eAdmin && !perfilAdmin?.eh_admin) {
    return NextResponse.json({ error: 'Só o administrador geral pode destituir administradores.' }, { status: 403 })
  }
  if (cooperativa.criado_por !== user.id && !perfilAdmin?.eh_admin) {
    return NextResponse.json({ error: 'Só quem registou a cooperativa pode nomear administradores.' }, { status: 403 })
  }
  if (userId === cooperativa.criado_por) {
    return NextResponse.json({ error: 'Quem registou a cooperativa é sempre administrador.' }, { status: 400 })
  }

  const { data: alvo } = await supabase
    .from('cooperativa_membros')
    .select('user_id, e_admin')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!alvo) return NextResponse.json({ error: 'Esta pessoa não é membro da cooperativa.' }, { status: 400 })

  const { error } = await supabase
    .from('cooperativa_membros')
    .update({ e_admin: eAdmin })
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
