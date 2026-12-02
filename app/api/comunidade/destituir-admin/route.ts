import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'
import { lerCorpoJson } from '@/lib/corpoJson'

/**
 * Só o administrador geral da eCo.op (perfis.eh_admin) pode retirar o título
 * de administrador a um membro de uma comunidade.
 */
export async function POST(request: NextRequest) {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { comunidadeId, userId } = await lerCorpoJson(request)
  if (typeof comunidadeId !== 'string' || typeof userId !== 'string') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const { data: comunidade } = await supabase.from('comunidades').select('id').eq('id', comunidadeId).maybeSingle()
  if (!comunidade) return NextResponse.json({ error: 'Comunidade não encontrada.' }, { status: 404 })

  const { data, error } = await supabase
    .from('comunidade_membros')
    .update({ e_admin: false })
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)
    .select('user_id')
  if (error) return erroServidor('comunidade/destituir-admin', error, 'Não foi possível destituir o administrador.', 500)
  if (!data || data.length === 0) return NextResponse.json({ error: 'Esta pessoa não é membro da comunidade.' }, { status: 400 })

  return NextResponse.json({ ok: true })
}
