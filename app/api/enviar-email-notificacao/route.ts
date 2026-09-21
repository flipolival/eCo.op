import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Envia por email uma notificação que já foi criada dentro da app,
 * usando o Resend (a mesma conta/domínio já usados para o email de
 * confirmação de conta no Supabase). Só é chamado quando a pessoa tem
 * "Receber também por email" ativado nas preferências de notificações.
 */
export async function POST(request: Request) {
  const { userId, titulo, mensagem, link } = await request.json()

  const resendApiKey = process.env.RESEND_API_KEY
  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ecoop-app.com'

  if (!resendApiKey) {
    console.log('[email de notificação - RESEND_API_KEY não configurado]', { userId, titulo })
    return NextResponse.json({ enviado: false, motivo: 'RESEND_API_KEY não configurado.' })
  }
  if (!userId || !titulo) {
    return NextResponse.json({ enviado: false, motivo: 'Dados em falta.' }, { status: 400 })
  }

  // Precisamos da service role key para ir buscar o email do
  // destinatário — a tabela auth.users não é acessível com a chave anon.
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: userData, error: erroUser } = await supabaseAdmin.auth.admin.getUserById(userId)
  if (erroUser || !userData.user?.email) {
    return NextResponse.json({ enviado: false, motivo: 'Não foi possível encontrar o email do destinatário.' })
  }

  const linkCompleto = link ? `${siteUrl}${link.startsWith('/') ? link : '/' + link}` : siteUrl

  const html = `
    <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto; color: #2b2620;">
      <h2 style="color: #2b3018;">${escaparHtml(titulo)}</h2>
      ${mensagem ? `<p>${escaparHtml(mensagem)}</p>` : ''}
      <p><a href="${linkCompleto}" style="background: #614051; color: white; padding: 0.6rem 1.2rem; border-radius: 6px; text-decoration: none; display: inline-block;">Ver na eCo.op</a></p>
      <p style="font-size: 0.8rem; color: #5a5346; margin-top: 2rem;">
        Estás a receber isto porque ativaste notificações por email nas preferências da tua conta eCo.op.
        Podes desativar em qualquer momento em Perfil → Preferências de notificações.
      </p>
    </div>
  `

  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: remetente,
        to: userData.user.email,
        subject: titulo,
        html,
      }),
    })

    if (!resposta.ok) {
      const corpoErro = await resposta.text()
      console.error('[Resend] falha ao enviar email de notificação:', corpoErro)
      return NextResponse.json({ enviado: false, motivo: 'O Resend recusou o envio.' })
    }

    return NextResponse.json({ enviado: true })
  } catch (e: any) {
    console.error('[Resend] erro de rede ao enviar email de notificação:', e)
    return NextResponse.json({ enviado: false, motivo: 'Erro de rede ao contactar o Resend.' })
  }
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
