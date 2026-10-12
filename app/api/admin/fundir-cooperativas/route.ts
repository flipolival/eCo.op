import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

/**
 * Funde duas cooperativas duplicadas: tudo o que era de `removerId`
 * (membros, pedidos, mensagens, dados) passa para `manterId`, e `removerId`
 * é apagada. Só administradores (perfis.eh_admin), pela sessão iniciada.
 */
export async function POST(request: NextRequest) {
  const { manterId, removerId } = await request.json()
  if (typeof manterId !== 'string' || typeof removerId !== 'string' || manterId === removerId) {
    return NextResponse.json({ error: 'Escolhe duas cooperativas diferentes.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  if (!userData.user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  const { data: perfil } = await supabase.from('perfis').select('eh_admin').eq('user_id', userData.user.id).maybeSingle()
  if (!perfil?.eh_admin) return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })

  const { error } = await supabase.rpc('fundir_cooperativas', { p_manter: manterId, p_remover: removerId })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  // O número de produtores cobertos pode ter mudado: ajusta a mensalidade.
  try {
    await recalcularSubscricaoCooperativa(manterId)
  } catch {
    // A fusão já está feita; a quantidade é reajustada na próxima alteração.
  }

  return NextResponse.json({ ok: true })
}
