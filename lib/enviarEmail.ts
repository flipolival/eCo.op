// Envio de emails transacionais via Resend (só para usar no servidor).
// Sem RESEND_API_KEY configurado, regista na consola e devolve false.

import { lerEnv, descreverEnv } from '@/lib/env'

export function escaparHtml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export async function enviarEmail(opcoes: {
  para: string
  assunto: string
  html: string
  responderPara?: string
}): Promise<boolean> {
  const chave = lerEnv('RESEND_API_KEY')
  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'

  if (!chave) {
    console.log('[email - RESEND_API_KEY não configurado]', { para: opcoes.para, assunto: opcoes.assunto })
    return false
  }

  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: remetente,
        to: opcoes.para,
        subject: opcoes.assunto,
        html: opcoes.html,
        ...(opcoes.responderPara ? { reply_to: opcoes.responderPara } : {}),
      }),
    })
    if (!resposta.ok) {
      console.error('[Resend] falha ao enviar email:', await resposta.text(), descreverEnv('RESEND_API_KEY'))
      return false
    }
    return true
  } catch (e) {
    console.error('[Resend] erro de rede ao enviar email:', e)
    return false
  }
}

export const EMAIL_ADMIN = 'apoio@ecoop-app.com'
