import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'
import { lerCorpoJson } from '@/lib/corpoJson'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Importação em massa de emails para a mailing list de "Negócio"
 * (interessados_negocio), a partir de um CSV lido no browser pela
 * página /admin/negocio-interessados. Ignora emails inválidos e
 * duplicados (não é um erro, apenas não os volta a inserir).
 * Só administradores, identificados pela sessão (cookies).
 */
export async function POST(request: NextRequest) {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { emails } = await lerCorpoJson(request)

  if (!Array.isArray(emails) || emails.length === 0) {
    return NextResponse.json({ error: 'Nenhum email para importar.' }, { status: 400 })
  }

  const emailsValidos = Array.from(
    new Set(
      emails
        .map((e) => (typeof e === 'string' ? e : '').trim().toLowerCase())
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

  if (error) return erroServidor('admin/importar-interessados-negocio', error, 'Não foi possível importar os interessados.', 500)

  return NextResponse.json({ ok: true, importados: emailsValidos.length, ignorados })
}
