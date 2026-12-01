import { after, NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { TIPOS_DO_BROWSER, UUID_REGEX, criarNotificacao, limparTexto, linkInterno } from '@/lib/notificacoesServidor'
import { existeRelacao } from '@/lib/relacoesNotificacao'

/**
 * Cria a notificação dentro da app e despacha email/push conforme as
 * preferências do DESTINATÁRIO (a lógica está em criarNotificacao). Corre no
 * servidor, com a service role, porque quem despoleta a notificação não pode
 * ler as preferências privadas de outra pessoa.
 *
 * Exige sessão, só aceita os tipos que o browser pode pedir (TIPOS_DO_BROWSER),
 * exige uma relação real entre remetente e destinatário (existeRelacao), limpa
 * o texto e só aceita links internos. O email e o push levam texto fixo por tipo
 * (TEXTO_FIXO_POR_TIPO): o texto do browser só aparece dentro da app.
 * Limitada por pessoa, por par remetente→destinatário e por destinatário.
 * Todos os limites falham fechado: sem base de dados, o pedido é recusado.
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
  // Nenhum fluxo da app notifica a própria pessoa.
  if (userId === user.id) {
    return NextResponse.json({ error: 'Dados em falta ou inválidos.' }, { status: 400 })
  }

  const falharFechado = { falharFechado: true }
  const limiteExcedido = (mensagem: string) => NextResponse.json({ error: mensagem }, { status: 429 })

  // 1) Limites por pessoa (antes de qualquer consulta, para não deixar martelar a base de dados).
  if (!(await dentroDoLimite(supabase, `notificar:${user.id}`, 120, 3600, falharFechado))) {
    return limiteExcedido('Demasiados pedidos. Tenta outra vez mais tarde.')
  }
  if (!(await dentroDoLimite(supabase, `notificar-dia:${user.id}`, 500, 86400, falharFechado))) {
    return limiteExcedido('Demasiados pedidos hoje. Tenta outra vez amanhã.')
  }

  // 2) Tem de existir uma relação real (conversa, encomenda, pedido, troca...) entre os dois.
  if (!(await existeRelacao(supabase, user.id, userId, tipo))) {
    return NextResponse.json({ error: 'Não é possível notificar esta pessoa.' }, { status: 403 })
  }

  // 3) Limites por destinatário: só depois da relação, para que quem não a tem
  //    não consiga gastar a quota de outra pessoa.
  if (!(await dentroDoLimite(supabase, `notificar-par:${user.id}:${userId}`, 60, 3600, falharFechado))) {
    return limiteExcedido('Demasiados pedidos para esta pessoa. Tenta outra vez mais tarde.')
  }
  if (!(await dentroDoLimite(supabase, `notificar-dest:${userId}`, 200, 3600, falharFechado))) {
    return limiteExcedido('Esta pessoa já recebeu muitas notificações. Tenta outra vez mais tarde.')
  }

  const dados = { userId, tipo, titulo, mensagem: limparTexto(corpo?.mensagem, 1000), link: linkInterno(corpo?.link) }

  // after() garante que a gravação e o envio terminam mesmo depois de a resposta
  // ser devolvida (na Vercel, trabalho pendente sem isto pode ser cortado).
  after(async () => {
    try {
      await criarNotificacao(supabase, dados, {
        // Teto de emails do mesmo remetente para a mesma pessoa; acima disto a
        // notificação na app e o push continuam, só o email pára.
        autorizarEmail: () => dentroDoLimite(supabase, `notificar-email:${user.id}:${userId}`, 10, 3600, falharFechado),
      })
    } catch (e) {
      console.error('Falha ao criar a notificação:', e)
    }
  })

  return NextResponse.json({ ok: true })
}
