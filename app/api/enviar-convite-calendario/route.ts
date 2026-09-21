import { NextResponse } from 'next/server'
import { gerarConteudoICS, linkGoogleCalendar } from '@/lib/calendario'

/**
 * Envia por email um convite de calendário para um evento (ex: prazo de
 * uma Ajudada) — com um link direto para o Google Calendar e um ficheiro
 * .ics em anexo, que a maioria dos clientes de email/calendário reconhece
 * automaticamente (Nextcloud, Outlook, Apple Calendar, etc.). Usa o mesmo
 * Resend já configurado para os emails de notificação.
 */
export async function POST(request: Request) {
  const { email, titulo, descricao, dataInicio, dataFim, link, uid } = await request.json()

  const resendApiKey = process.env.RESEND_API_KEY
  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'

  if (!resendApiKey) {
    console.log('[email de convite - RESEND_API_KEY não configurado]', { email, titulo })
    return NextResponse.json({ enviado: false, motivo: 'RESEND_API_KEY não configurado.' })
  }
  if (!email || !titulo || !dataInicio) {
    return NextResponse.json({ enviado: false, motivo: 'Dados em falta.' }, { status: 400 })
  }

  const linkGoogle = linkGoogleCalendar(titulo, descricao || '', dataInicio, link, dataFim)
  const conteudoIcs = gerarConteudoICS(titulo, descricao || '', dataInicio, uid || titulo, link, dataFim)
  const icsBase64 = Buffer.from(conteudoIcs, 'utf-8').toString('base64')

  const html = `
    <div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto; color: #2b2620;">
      <h2 style="color: #2f3d24;">${escaparHtml(titulo)}</h2>
      ${descricao ? `<p>${escaparHtml(descricao)}</p>` : ''}
      <p>
        <a href="${linkGoogle}" style="background: #4a5d3a; color: white; padding: 0.6rem 1.2rem; border-radius: 6px; text-decoration: none; display: inline-block;">Adicionar ao Google Calendar</a>
      </p>
      <p style="font-size: 0.85rem; color: #5a5346;">
        Para outros calendários (Nextcloud, Outlook, Apple Calendar, etc.), abre o ficheiro .ics em anexo.
      </p>
      ${link ? `<p><a href="${link}" style="color: #614051;">Ver na eCo.op</a></p>` : ''}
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
        to: email,
        subject: `Convite: ${titulo}`,
        html,
        attachments: [
          {
            filename: 'convite.ics',
            content: icsBase64,
          },
        ],
      }),
    })

    if (!resposta.ok) {
      const corpoErro = await resposta.text()
      console.error('[Resend] falha ao enviar email de convite:', corpoErro)
      return NextResponse.json({ enviado: false, motivo: 'O Resend recusou o envio.' })
    }

    return NextResponse.json({ enviado: true })
  } catch (e: any) {
    console.error('[Resend] erro de rede ao enviar email de convite:', e)
    return NextResponse.json({ enviado: false, motivo: 'Erro de rede ao contactar o Resend.' })
  }
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
