import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { erroServidor } from '@/lib/erroServidor'

/**
 * A própria pessoa desvincula-se de uma cooperativa (deixa de ser membro).
 * A pessoa vem sempre da sessão: só pode remover o seu próprio vínculo.
 * Usa permissões de serviço porque a tabela cooperativa_membros não permite
 * apagar linhas diretamente a partir do browser.
 */
export async function POST(request: NextRequest) {
  const { cooperativaId } = await request.json()
  if (!cooperativaId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  const { data: membro } = await supabase
    .from('cooperativa_membros')
    .select('user_id')
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (!membro) return NextResponse.json({ error: 'Não és membro desta cooperativa.' }, { status: 400 })

  const { error } = await supabase
    .from('cooperativa_membros')
    .delete()
    .eq('cooperativa_id', cooperativaId)
    .eq('user_id', user.id)
  if (error) return erroServidor('cooperativa/sair', error, 'Não foi possível sair da cooperativa.', 500)

  return NextResponse.json({ ok: true })
}
