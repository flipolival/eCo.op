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
 * Regista um email na mailing list de pessoas interessadas na
 * modalidade "Negócio" (encomendas diretas e recorrentes entre
 * negócios e produtores) — funcionalidade ainda em construção,
 * pedida a partir de /negocio. Ver migration_interessados_negocio.sql.
 */
export async function POST(request: NextRequest) {
  const { email } = (await request.json()) as { email?: string }
  const emailLimpo = (email || '').trim().toLowerCase()

  if (!emailLimpo || !EMAIL_REGEX.test(emailLimpo)) {
    return NextResponse.json({ error: 'Escreve um email válido.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  // Já pode estar inscrito de uma vez anterior — não é um erro, apenas
  // confirmamos que está na lista.
  const { error } = await supabase
    .from('interessados_negocio')
    .upsert({ email: emailLimpo }, { onConflict: 'email', ignoreDuplicates: true })

  if (error) {
    return NextResponse.json({ error: 'Não foi possível guardar o email. Tenta outra vez.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
