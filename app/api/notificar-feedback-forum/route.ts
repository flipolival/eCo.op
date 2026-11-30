import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { UUID_REGEX, criarNotificacao } from '@/lib/notificacoesServidor'

const EMAIL_ADMIN = 'apoio@ecoop-app.com'
const NOME_CATEGORIA_FEEDBACK = 'feedback sobre a eco.op'

/**
 * Chamado depois de criar um tópico no fórum. Se a categoria escolhida for
 * "Feedback sobre a eCo.op", avisa a conta de apoio (apoio@ecoop-app.com) —
 * dentro da app e por email.
 *
 * Exige sessão e só aceita o autor do tópico; cada tópico só avisa uma vez
 * (impede repetir o pedido para encher a caixa de entrada da equipa).
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const topicoId = typeof corpo?.topicoId === 'string' ? corpo.topicoId : ''
  if (!UUID_REGEX.test(topicoId)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const { data: topico } = await supabase
    .from('forum_topicos')
    .select('titulo, autor_id, categoria_id, forum_categorias(nome)')
    .eq('id', topicoId)
    .maybeSingle()

  if (topico && (topico as any).autor_id !== user.id) {
    return NextResponse.json({ error: 'Só o autor do tópico pode pedir este aviso.' }, { status: 403 })
  }

  const nomeCategoria = (topico as any)?.forum_categorias?.nome as string | undefined
  if (!topico || !nomeCategoria || nomeCategoria.trim().toLowerCase() !== NOME_CATEGORIA_FEEDBACK) {
    // Não é um tópico de feedback — nada a fazer.
    return NextResponse.json({ ok: true, notificado: false })
  }

  // Um aviso por tópico, e um teto por pessoa.
  if (!(await dentroDoLimite(supabase, `feedback-forum:${topicoId}`, 1, 86400))) {
    return NextResponse.json({ ok: true, notificado: false })
  }
  if (!(await dentroDoLimite(supabase, `feedback-forum-user:${user.id}`, 10, 3600))) return respostaLimite()

  // Encontra a conta de apoio pelo email para lhe poder criar a
  // notificação dentro da app (a tabela notificacoes referencia user_id).
  const { data: listaUsers } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const contaApoio = listaUsers?.users?.find((u) => u.email?.toLowerCase() === EMAIL_ADMIN)

  if (!contaApoio) {
    return NextResponse.json({ ok: true, notificado: false, motivo: 'Conta de apoio não encontrada.' })
  }

  try {
    await criarNotificacao(supabase, {
      userId: contaApoio.id,
      tipo: 'feedback_forum',
      titulo: 'Novo feedback no fórum',
      mensagem: (topico as any).titulo,
      link: `/forum/${topicoId}`,
    })
  } catch {
    // Falha silenciosa: não deve bloquear a publicação do tópico.
  }

  return NextResponse.json({ ok: true, notificado: true })
}
