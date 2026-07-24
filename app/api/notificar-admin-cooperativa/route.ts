import { NextRequest, NextResponse } from 'next/server'

const EMAIL_ADMIN = 'filipeolival@disroot.org'

/**
 * Envia um email direto ao administrador (endereço fixo, não depende
 * de ter conta na plataforma) sempre que alguém se regista a indicar
 * que pertence a uma cooperativa — para que o pedido não passe
 * despercebido em /admin/cooperativas.
 */
export async function POST(request: NextRequest) {
  const { nomePessoa, cooperativaNome } = await request.json()

  const resendApiKey = process.env.RESEND_API_KEY
  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ecoop-app.com'

  if (!resendApiKey) {
    console.log('[aviso admin cooperativa - RESEND_API_KEY não configurado]', { nomePessoa, cooperativaNome })
    return NextResponse.json({ enviado: false, motivo: 'RESEND_API_KEY não configurado.' })
  }
  if (!cooperativaNome) {
    return NextResponse.json({ enviado: false, motivo: 'Dados em falta.' }, { status: 400 })
  }

  const html = `
    <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto; color: #2b2620;">
      <h2 style="color: #2f3d24;">Novo pedido de cooperativa</h2>
      <p><strong>${escaparHtml(nomePessoa || 'Alguém')}</strong> registou-se a indicar que pertence a <strong>${escaparHtml(cooperativaNome)}</strong>.</p>
      <p><a href="${siteUrl}/admin/cooperativas" style="background: #b5652a; color: white; padding: 0.6rem 1.2rem; border-radius: 6px; text-decoration: none; display: inline-block;">Rever pedidos</a></p>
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
        to: EMAIL_ADMIN,
        subject: `Novo pedido de cooperativa: ${cooperativaNome}`,
        html,
      }),
    })

    if (!resposta.ok) {
      const corpoErro = await resposta.text()
      console.error('[Resend] falha ao avisar admin de cooperativa:', corpoErro)
      return NextResponse.json({ enviado: false })
    }

    return NextResponse.json({ enviado: true })
  } catch (e) {
    console.error('[Resend] erro de rede ao avisar admin de cooperativa:', e)
    return NextResponse.json({ enviado: false })
  }
}

function escaparHtml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
