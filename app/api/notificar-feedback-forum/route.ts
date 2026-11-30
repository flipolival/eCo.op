import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { UUID_REGEX, criarNotificacao } from '@/lib/notificacoesServidor'
import { EMAIL_ADMIN } from '@/lib/enviarEmail'

const NOME_CATEGORIA_FEEDBACK = 'feedback sobre a eco.op'

type TopicoFeedback = {
  titulo: string
  autor_id: string
  forum_categorias: { nome: string } | { nome: string }[] | null
}

/**
 * Chamado depois de criar um tópico no fórum. Se a categoria escolhida
 * for "Feedback sobre a eCo.op", avisa a conta de apoio
 * (apoio@ecoop-app.com) — dentro da app e por email — para que a
 * equipa não perca comentários/sugestões dos utilizadores.
 *
 * Exige sessão e só avisa por tópicos de que a própria pessoa é autora
 * (senão qualquer pessoa podia disparar avisos com o id de tópicos alheios).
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

  if (!(await dentroDoLimite(supabase, `feedback-forum:${user.id}`, 10, 3600))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }

  const { data } = await supabase
    .from('forum_topicos')
    .select('titulo, autor_id, forum_categorias(nome)')
    .eq('id', topicoId)
    .maybeSingle()

  const topico = data as unknown as TopicoFeedback | null
  if (!topico || topico.autor_id !== user.id) {
    return NextResponse.json({ ok: true, notificado: false })
  }

  const categoria = Array.isArray(topico.forum_categorias) ? topico.forum_categorias[0] : topico.forum_categorias
  const nomeCategoria = categoria?.nome
  if (!nomeCategoria || nomeCategoria.trim().toLowerCase() !== NOME_CATEGORIA_FEEDBACK) {
    // Não é um tópico de feedback — nada a fazer.
    return NextResponse.json({ ok: true, notificado: false })
  }

  // Encontra a conta de apoio pelo email para lhe poder criar a
  // notificação dentro da app (a tabela notificacoes referencia
  // user_id, não email). Percorre todas as páginas.
  let contaApoio: { id: string } | undefined
  for (let pagina = 1; !contaApoio; pagina++) {
    const { data: listaUsers, error } = await supabase.auth.admin.listUsers({ page: pagina, perPage: 1000 })
    if (error || !listaUsers?.users?.length) break
    contaApoio = listaUsers.users.find((u) => u.email?.toLowerCase() === EMAIL_ADMIN)
    if (listaUsers.users.length < 1000) break
  }

  if (!contaApoio) {
    return NextResponse.json({ ok: true, notificado: false, motivo: 'Conta de apoio não encontrada.' })
  }

  // Chamada direta (o tipo "feedback_forum" é só do servidor, não passa por /api/notificar).
  const notificado = await criarNotificacao(supabase, {
    userId: contaApoio.id,
    tipo: 'feedback_forum',
    titulo: 'Novo feedback no fórum',
    mensagem: topico.titulo,
    link: `/forum/${topicoId}`,
  })

  return NextResponse.json({ ok: true, notificado })
}
