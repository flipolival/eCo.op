import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'

/**
 * Remove um membro da cooperativa, como nas comunidades: o fundador (quem
 * registou a cooperativa) e os administradores da eCo.op removem qualquer
 * membro; os administradores da cooperativa removem membros que não sejam
 * administradores. A pessoa vem da sessão.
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

  const { data: cooperativa } = await supabase.from('cooperativas').select('criado_por').eq('id', cooperativaId).maybeSingle()
  if (!cooperativa) return NextResponse.json({ error: 'Cooperativa não encontrada.' }, { status: 404 })
  if (userId === cooperativa.criado_por) {
    return NextResponse.json({ error: 'Quem registou a cooperativa não pode ser removido.' }, { status: 400 })
  }

  const { data: perfilAdmin } = await supabase.from('perfis').select('eh_admin').eq('user_id', user.id).maybeSingle()
  const ehFundador = cooperativa.criado_por === user.id || !!perfilAdmin?.eh_admin

  const { data: eu } = await supabase
    .from('cooperativa_membros')
    .select('e_admin')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!ehFundador && !eu?.e_admin) {
    return NextResponse.json({ error: 'Só administradores podem remover membros.' }, { status: 403 })
  }

  const { data: alvo } = await supabase
    .from('cooperativa_membros')
    .select('user_id, e_admin')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
    .maybeSingle()
  if (!alvo) return NextResponse.json({ error: 'Esta pessoa não é membro da cooperativa.' }, { status: 400 })
  if (alvo.e_admin && !ehFundador) {
    return NextResponse.json({ error: 'Só quem registou a cooperativa pode remover administradores.' }, { status: 403 })
  }

  const { error } = await supabase
    .from('cooperativa_membros')
    .delete()
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true })
}
