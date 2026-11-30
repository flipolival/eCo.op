import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { TIPOS_DO_BROWSER, UUID_REGEX, criarNotificacao, limparTexto, linkInterno } from '@/lib/notificacoesServidor'

// Limites por pessoa que envia (janela de 10 minutos). O total é generoso
// porque as mensagens de grupo notificam cada membro com uma chamada.
const MAX_TOTAL_POR_REMETENTE = 600
const MAX_POR_DESTINATARIO = 30
const JANELA_SEGUNDOS = 600

/**
 * Cria uma notificação para outro utilizador, a pedido de alguém com sessão
 * iniciada (ex.: quem envia uma mensagem avisa o destinatário). Corre no
 * servidor porque só ele pode ler as preferências privadas do destinatário.
 *
 * Exige sessão; só aceita os tipos em TIPOS_DO_BROWSER; o link tem de ser um
 * caminho dentro da app; o texto tem tamanho máximo; e há limites por
 * remetente e por destinatário. Os tipos gerados só pelo servidor (cron,
 * cooperativas, ...) não passam por aqui: usam criarNotificacao diretamente.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const userId = typeof corpo?.userId === 'string' ? corpo.userId : ''
  const tipo = typeof corpo?.tipo === 'string' ? corpo.tipo : ''
  const titulo = limparTexto(corpo?.titulo, 150)
  const mensagem = limparTexto(corpo?.mensagem, 500)
  const link = linkInterno(corpo?.link)

  if (!UUID_REGEX.test(userId) || !titulo) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }
  if (!TIPOS_DO_BROWSER.has(tipo)) {
    return NextResponse.json({ error: 'Tipo de notificação inválido.' }, { status: 400 })
  }

  if (!(await dentroDoLimite(supabase, `notificar:${user.id}`, MAX_TOTAL_POR_REMETENTE, JANELA_SEGUNDOS))) {
    return respostaLimite()
  }
  if (!(await dentroDoLimite(supabase, `notificar:${user.id}:${userId}`, MAX_POR_DESTINATARIO, JANELA_SEGUNDOS))) {
    return respostaLimite()
  }

  // O destinatário tem de ser um utilizador que existe.
  const { data: destinatario } = await supabase.from('perfis').select('user_id').eq('user_id', userId).maybeSingle()
  if (!destinatario) {
    return NextResponse.json({ error: 'Destinatário não encontrado.' }, { status: 404 })
  }

  await criarNotificacao(supabase, { userId, tipo, titulo, mensagem, link })

  return NextResponse.json({ ok: true })
}
