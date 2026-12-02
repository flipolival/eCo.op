import { NextResponse } from 'next/server'
import { criarClienteServico } from '@/lib/sessao'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { lerCorpoJson } from '@/lib/corpoJson'

const DESTINO = process.env.CONTACT_EMAIL || 'apoio@ecoop-app.com'

function escaparHtml(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Formulário de contacto: envia a mensagem por email para a equipa (Resend,
 * a mesma conta já usada nas notificações). O email de quem escreve vai em
 * "reply_to", para se poder responder diretamente.
 */
export async function POST(request: Request) {
  // Nunca lança: corpo ausente, JSON inválido ou que não seja um objeto (null, lista, texto) dão {}.
  const corpo = await lerCorpoJson(request)
  const nome = String(corpo.nome ?? '').trim().slice(0, 100)
  const email = String(corpo.email ?? '').trim().slice(0, 200)
  const assunto = String(corpo.assunto ?? '').trim().slice(0, 150)
  const mensagem = String(corpo.mensagem ?? '').trim().slice(0, 5000)

  // Campo escondido que só robôs preenchem: finge sucesso e não envia nada.
  if (corpo.website) return NextResponse.json({ enviado: true })

  if (!nome || !mensagem || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ enviado: false, error: 'Dados em falta ou inválidos.' }, { status: 400 })
  }

  // Cada mensagem vira um email para a equipa: limita por IP e com um teto global.
  // Falha fechado: se não for possível verificar o limite, o pedido é recusado.
  const servico = criarClienteServico()
  if (!(await dentroDoLimite(servico, `contacto:ip:${chaveCliente(request)}`, 5, 3600, { falharFechado: true }))) return respostaLimite()
  if (!(await dentroDoLimite(servico, 'contacto:global', 200, 3600, { falharFechado: true }))) return respostaLimite()

  const resendApiKey = process.env.RESEND_API_KEY
  if (!resendApiKey) {
    console.warn('[contacto] RESEND_API_KEY não configurado: mensagem não enviada')
    return NextResponse.json({ enviado: false, error: 'O envio de email não está configurado.' }, { status: 503 })
  }

  const remetente = process.env.RESEND_FROM_EMAIL || 'eCo.op <naoresponda@ecoop-app.com>'
  const titulo = assunto ? `[Contacto eCo.op] ${assunto}` : `[Contacto eCo.op] Mensagem de ${nome}`
  const html = `
    <div style="font-family: Georgia, serif; max-width: 560px; color: #2b2620;">
      <p><strong>Nome:</strong> ${escaparHtml(nome)}<br /><strong>Email:</strong> ${escaparHtml(email)}</p>
      ${assunto ? `<p><strong>Assunto:</strong> ${escaparHtml(assunto)}</p>` : ''}
      <p style="white-space: pre-wrap;">${escaparHtml(mensagem)}</p>
    </div>
  `

  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: remetente, to: DESTINO, reply_to: email, subject: titulo, html }),
    })
    if (!resposta.ok) {
      console.error('[Resend] falha ao enviar mensagem de contacto:', await resposta.text())
      return NextResponse.json({ enviado: false, error: 'Não foi possível enviar a mensagem.' }, { status: 502 })
    }
    return NextResponse.json({ enviado: true })
  } catch (e) {
    console.error('[Resend] erro de rede ao enviar mensagem de contacto:', e)
    return NextResponse.json({ enviado: false, error: 'Não foi possível enviar a mensagem.' }, { status: 502 })
  }
}
