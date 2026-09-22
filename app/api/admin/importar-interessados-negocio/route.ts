import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Importação em massa de emails para a mailing list de "Negócio"
 * (interessados_negocio), a partir de um CSV lido no browser pela
 * página /admin/negocio-interessados. Ignora emails inválidos e
 * duplicados (não é um erro, apenas não os volta a inserir).
 */
export async function POST(request: NextRequest) {
  const { adminUserId, emails } = (await request.json()) as { adminUserId?: string; emails?: string[] }

  if (!adminUserId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }
  if (!Array.isArray(emails) || emails.length === 0) {
    return NextResponse.json({ error: 'Nenhum email para importar.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const { data: admin } = await supabase.from('perfis').select('eh_admin').eq('user_id', adminUserId).maybeSingle()
  if (!admin?.eh_admin) {
    return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })
  }

  const emailsValidos = Array.from(
    new Set(
      emails
        .map((e) => (e || '').trim().toLowerCase())
        .filter((e) => EMAIL_REGEX.test(e))
    )
  )
  const ignorados = emails.length - emailsValidos.length

  if (emailsValidos.length === 0) {
    return NextResponse.json({ error: 'Nenhum email válido encontrado no ficheiro.' }, { status: 400 })
  }

  const { error } = await supabase
    .from('interessados_negocio')
    .upsert(
      emailsValidos.map((email) => ({ email })),
      { onConflict: 'email', ignoreDuplicates: true }
    )

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true, importados: emailsValidos.length, ignorados })
}
