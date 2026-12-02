import { NextRequest, NextResponse } from 'next/server'
import { criarClienteServico } from '@/lib/sessao'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Regista um email na mailing list de pessoas interessadas na
 * modalidade "Negócio" (encomendas diretas e recorrentes entre
 * negócios e produtores) — funcionalidade ainda em construção,
 * pedida a partir de /negocio. Ver migration_interessados_negocio.sql.
 *
 * É um formulário público (sem sessão), por isso fica limitado por IP e
 * com um teto global por hora.
 */
export async function POST(request: NextRequest) {
  const corpo = (await request.json().catch(() => null)) as { email?: string } | null
  const emailLimpo = (typeof corpo?.email === 'string' ? corpo.email : '').trim().toLowerCase()

  if (!emailLimpo || emailLimpo.length > 254 || !EMAIL_REGEX.test(emailLimpo)) {
    return NextResponse.json({ error: 'Escreve um email válido.' }, { status: 400 })
  }

  const supabase = criarClienteServico()

  // Falha fechado (como /api/contacto): se não for possível verificar o limite, o pedido é recusado.
  if (!(await dentroDoLimite(supabase, `negocio:ip:${chaveCliente(request)}`, 5, 3600, { falharFechado: true }))) return respostaLimite()
  if (!(await dentroDoLimite(supabase, 'negocio:global', 300, 3600, { falharFechado: true }))) return respostaLimite()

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
