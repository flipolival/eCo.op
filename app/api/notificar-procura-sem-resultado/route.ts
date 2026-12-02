import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { lerCorpoJson } from '@/lib/corpoJson'
import { limparTexto } from '@/lib/notificacoesServidor'

// Máximo de avisos deste tipo que cada produtor recebe por dia, venham de quem vierem.
const MAX_AVISOS_POR_PRODUTOR_POR_DIA = 3

// Só letras, números, espaços, hífen e apóstrofo. Sem pontos, barras, dois-pontos,
// arrobas ou aspas, não há como escrever um endereço (nem "bit.ly/x"), um email ou
// markup; e uma sequência longa de dígitos (telefone) também não passa.
const TERMO_VALIDO = /^[\p{L}\p{N}][\p{L}\p{N} '’-]{1,59}$/u
const SEQUENCIA_DE_DIGITOS = /\d{6,}/

/**
 * Avisa os produtores que ativaram "notificar procura sem resultado" de que
 * alguém pesquisou algo que não existe. Substitui o insert direto em
 * "notificacoes" feito pelo browser (que já não é permitido pela RLS).
 *
 * Exige sessão. O texto da notificação é fixo; só o termo pesquisado vem do
 * cliente e tem de passar pela lista de caracteres acima. Os limites falham
 * fechado, são por pessoa (hora e dia) e, do lado de quem recebe, por produtor:
 * assim ninguém inunda uma caixa de entrada, e não há um teto global que uma só
 * pessoa possa esgotar para bloquear as outras.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, servico } = sessao

  const corpo = await lerCorpoJson(request)
  const termo = limparTexto(corpo.termo, 100)?.replace(/\s+/g, ' ').trim()
  if (!termo || !TERMO_VALIDO.test(termo) || SEQUENCIA_DE_DIGITOS.test(termo)) {
    return NextResponse.json({ error: 'Termo inválido.' }, { status: 400 })
  }

  if (!(await dentroDoLimite(servico, `procura:u:${user.id}`, 5, 3600, { falharFechado: true }))) return respostaLimite()
  if (!(await dentroDoLimite(servico, `procura-dia:u:${user.id}`, 20, 86400, { falharFechado: true }))) return respostaLimite()

  const { data: produtores, error } = await servico
    .from('produtores')
    .select('user_id')
    .eq('aprovado', true)
    .eq('notificar_procura_sem_resultado', true)
    .neq('user_id', user.id)

  if (error) return NextResponse.json({ error: 'Não foi possível enviar o aviso.' }, { status: 500 })
  const destinatarios = Array.from(new Set((produtores ?? []).map((p: { user_id: string }) => p.user_id)))
  if (destinatarios.length === 0) return NextResponse.json({ ok: true, avisados: 0 })

  // Produtores que já receberam o máximo de avisos deste tipo nas últimas 24 h.
  const desde = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const avisosRecentes = new Map<string, number>()
  for (let i = 0; i < destinatarios.length; i += 100) {
    const { data: recentes, error: erroRecentes } = await servico
      .from('notificacoes')
      .select('user_id')
      .eq('tipo', 'procura_sem_resultado')
      .gte('criado_em', desde)
      .in('user_id', destinatarios.slice(i, i + 100))
      .limit(1000)
    if (erroRecentes) return NextResponse.json({ error: 'Não foi possível enviar o aviso.' }, { status: 500 })
    for (const r of (recentes ?? []) as { user_id: string }[]) {
      avisosRecentes.set(r.user_id, (avisosRecentes.get(r.user_id) ?? 0) + 1)
    }
  }
  const aAvisar = destinatarios.filter((id) => (avisosRecentes.get(id) ?? 0) < MAX_AVISOS_POR_PRODUTOR_POR_DIA)
  if (aAvisar.length === 0) return NextResponse.json({ ok: true, avisados: 0 })

  const { error: erroInsercao } = await servico.from('notificacoes').insert(
    aAvisar.map((destinatario) => ({
      user_id: destinatario,
      tipo: 'procura_sem_resultado',
      titulo: 'Um cliente procurou um produto que não está disponível',
      mensagem: `Alguém pesquisou por "${termo}" e não encontrou nenhum produto correspondente.`,
      link: '/produtor/dashboard',
    }))
  )
  if (erroInsercao) return NextResponse.json({ error: 'Não foi possível enviar o aviso.' }, { status: 500 })

  return NextResponse.json({ ok: true, avisados: aAvisar.length })
}
