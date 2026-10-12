import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Define (ou remove) a cooperativa de um utilizador já existente,
 * fora do momento do registo. Fica sempre pendente até um
 * administrador confirmar em /admin/cooperativas.
 */
export async function POST(request: NextRequest) {
  const { userId, cooperativaNome } = await request.json()

  if (!userId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  // Quem já é membro confirmado de alguma cooperativa gere as suas cooperativas
  // em "As minhas cooperativas"; este campo antigo do perfil não lhes mexe.
  const { count: pertencas } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if ((pertencas || 0) > 0) return NextResponse.json({ ok: true, semAlteracao: true })

  const nomeLimpo = (cooperativaNome || '').trim() || null

  const { data: existente } = await supabase
    .from('perfis')
    .select('cooperativa_nome')
    .eq('user_id', userId)
    .maybeSingle()

  // Se a pessoa já estava confirmada com este mesmo nome, não mexe em nada.
  if (nomeLimpo && existente?.cooperativa_nome?.toLowerCase() === nomeLimpo.toLowerCase()) {
    return NextResponse.json({ ok: true, semAlteracao: true })
  }

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_nome: nomeLimpo, cooperativa_confirmada: false })
    .eq('user_id', userId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true, confirmada: false })
}
