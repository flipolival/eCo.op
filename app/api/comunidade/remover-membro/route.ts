import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'

/**
 * O administrador geral da eCo.op (perfis.eh_admin) remove um membro de uma
 * comunidade (mesmo sem ser membro dela). O fundador não pode ser removido.
 */
export async function POST(request: NextRequest) {
  const { comunidadeId, userId } = await request.json()
  if (typeof comunidadeId !== 'string' || typeof userId !== 'string') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data: comunidade } = await supabase.from('comunidades').select('criado_por').eq('id', comunidadeId).maybeSingle()
  if (!comunidade) return NextResponse.json({ error: 'Comunidade não encontrada.' }, { status: 404 })
  if (comunidade.criado_por === userId) {
    return NextResponse.json({ error: 'O fundador não pode ser removido.' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('comunidade_membros')
    .delete()
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)
    .select('user_id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data || data.length === 0) return NextResponse.json({ error: 'Esta pessoa não é membro da comunidade.' }, { status: 400 })

  return NextResponse.json({ ok: true })
}
