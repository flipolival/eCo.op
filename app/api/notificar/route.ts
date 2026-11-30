import { after, NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { TIPOS_DO_BROWSER, UUID_REGEX, criarNotificacao, limparTexto, linkInterno } from '@/lib/notificacoesServidor'

/**
 * Cria a notificação dentro da app e despacha email/push conforme as
 * preferências do DESTINATÁRIO (a lógica está em criarNotificacao). Corre no
 * servidor, com a service role, porque quem despoleta a notificação não pode
 * ler as preferências privadas de outra pessoa.
 *
 * Exige sessão, só aceita os tipos que o browser pode pedir (TIPOS_DO_BROWSER),
 * limpa o texto e só aceita links internos. Limitada por pessoa.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const userId = typeof corpo?.userId === 'string' ? corpo.userId : ''
  const tipo = typeof corpo?.tipo === 'string' ? corpo.tipo : ''
  const titulo = limparTexto(corpo?.titulo, 200)

  if (!UUID_REGEX.test(userId) || !titulo || !TIPOS_DO_BROWSER.has(tipo)) {
    return NextResponse.json({ error: 'Dados em falta ou inválidos.' }, { status: 400 })
  }

  if (!(await dentroDoLimite(supabase, `notificar:${user.id}`, 120, 3600))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }
  if (!(await dentroDoLimite(supabase, `notificar-dia:${user.id}`, 500, 86400))) {
    return NextResponse.json({ error: 'Demasiados pedidos hoje. Tenta outra vez amanhã.' }, { status: 429 })
  }

  const dados = { userId, tipo, titulo, mensagem: limparTexto(corpo?.mensagem, 1000), link: linkInterno(corpo?.link) }

  // after() garante que a gravação e o envio terminam mesmo depois de a resposta
  // ser devolvida (na Vercel, trabalho pendente sem isto pode ser cortado).
  after(async () => {
    try {
      await criarNotificacao(supabase, dados)
    } catch (e) {
      console.error('Falha ao criar a notificação:', e)
    }
  })

  return NextResponse.json({ ok: true })
}
