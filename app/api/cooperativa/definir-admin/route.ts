import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { ehAdministrador, listarAdministradores } from '@/lib/pedidosCooperativa'

/**
 * Um administrador da cooperativa nomeia (ou deixa de nomear) outro membro como
 * administrador. A cooperativa nunca fica sem administradores. A pessoa vem da sessão.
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

  if (!(await ehAdministrador(supabase, user.id, cooperativaId))) {
    return NextResponse.json({ error: 'Só os administradores da cooperativa podem gerir administradores.' }, { status: 403 })
  }

  const { data: alvo } = await supabase
    .from('cooperativa_membros')
    .select('user_id, e_admin')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!alvo) return NextResponse.json({ error: 'Esta pessoa não é membro da cooperativa.' }, { status: 400 })

  if (!eAdmin) {
    const admins = await listarAdministradores(supabase, cooperativaId)
    if (admins.length <= 1 && admins.includes(userId)) {
      return NextResponse.json({ error: 'A cooperativa tem de ter pelo menos um administrador.' }, { status: 400 })
    }
  }

  const { error } = await supabase
    .from('cooperativa_membros')
    .update({ e_admin: eAdmin })
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
