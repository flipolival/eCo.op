import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { erroServidor } from '@/lib/erroServidor'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

/**
 * Remove um membro da cooperativa, como nas comunidades: os administradores
 * da eCo.op removem qualquer membro; os administradores da cooperativa removem
 * membros que não sejam administradores. A pessoa vem da sessão.
 */
export async function POST(request: NextRequest) {
  const { cooperativaId, userId } = await request.json()
  if (!cooperativaId || !userId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })
  if (userId === user.id) {
    return NextResponse.json({ error: 'Não podes remover-te a ti próprio por aqui.' }, { status: 400 })
  }

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  const { data: cooperativa } = await supabase.from('cooperativas').select('id').eq('id', cooperativaId).maybeSingle()
  if (!cooperativa) return NextResponse.json({ error: 'Cooperativa não encontrada.' }, { status: 404 })

  const { data: perfilAdmin } = await supabase.from('perfis').select('eh_admin').eq('user_id', user.id).maybeSingle()
  const ehAdminEcoop = !!perfilAdmin?.eh_admin

  const { data: eu } = await supabase
    .from('cooperativa_membros')
    .select('e_admin')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!ehAdminEcoop && !eu?.e_admin) {
    return NextResponse.json({ error: 'Só administradores podem remover membros.' }, { status: 403 })
  }

  const { data: alvo } = await supabase
    .from('cooperativa_membros')
    .select('user_id, e_admin, coberto')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!alvo) return NextResponse.json({ error: 'Esta pessoa não é membro da cooperativa.' }, { status: 400 })
  if (alvo.e_admin && !ehAdminEcoop) {
    return NextResponse.json({ error: 'Só o administrador geral pode remover administradores.' }, { status: 403 })
  }

  const { error } = await supabase
    .from('cooperativa_membros')
    .delete()
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
  if (error) return erroServidor('cooperativa/remover-membro', error, 'Não foi possível remover o membro.', 500)

  // Se o membro removido estava coberto pelo plano, o número de blocos
  // faturados pode ter baixado: ajusta a subscrição Stripe. A remoção já
  // aconteceu, por isso uma falha aqui não a desfaz; fica registada e a
  // quantidade corrige-se no próximo recálculo desta cooperativa.
  if (alvo.coberto) {
    try {
      await recalcularSubscricaoCooperativa(cooperativaId)
    } catch (e) {
      console.error('[cooperativa/remover-membro] não foi possível recalcular a subscrição da cooperativa', cooperativaId, e)
    }
  }

  return NextResponse.json({ ok: true })
}
