import { NextRequest, NextResponse } from 'next/server'
import { obterUtilizadorOpcional, criarClienteServico } from '@/lib/sessao'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { limparTexto } from '@/lib/notificacoesServidor'

/**
 * Avisa os produtores que ativaram "notificar procura sem resultado" de que
 * alguém pesquisou algo que não existe. Substitui o insert direto em
 * "notificacoes" feito pelo browser (que já não é permitido pela RLS).
 *
 * O texto da notificação é fixo; só o termo pesquisado vem do cliente (limpo
 * e sem endereços). Quem não tem sessão também pode pedir — é um formulário
 * público — mas fica limitado por IP; quem tem sessão, por utilizador.
 */
export async function POST(request: NextRequest) {
  const corpo = await request.json().catch(() => null)
  const termo = limparTexto(corpo?.termo, 100)?.replace(/["“”\n\r]+/g, ' ').replace(/\s+/g, ' ').trim()

  if (!termo || /:\/\/|www\.|@/i.test(termo)) {
    return NextResponse.json({ error: 'Termo inválido.' }, { status: 400 })
  }

  const supabase = criarClienteServico()
  const utilizador = await obterUtilizadorOpcional()
  const chave = utilizador ? `procura:u:${utilizador.id}` : `procura:ip:${chaveCliente(request)}`

  if (!(await dentroDoLimite(supabase, chave, 5, 3600))) return respostaLimite()
  // Teto global, para que várias IPs juntas não inundem os produtores.
  if (!(await dentroDoLimite(supabase, 'procura:global', 100, 3600))) return respostaLimite()

  const { data: produtores, error } = await supabase
    .from('produtores')
    .select('user_id')
    .eq('aprovado', true)
    .eq('notificar_procura_sem_resultado', true)

  if (error) return NextResponse.json({ error: 'Não foi possível enviar o aviso.' }, { status: 500 })
  if (!produtores || produtores.length === 0) return NextResponse.json({ ok: true, avisados: 0 })

  const { error: erroInsercao } = await supabase.from('notificacoes').insert(
    produtores.map((p: { user_id: string }) => ({
      user_id: p.user_id,
      tipo: 'procura_sem_resultado',
      titulo: 'Um cliente procurou um produto que não está disponível',
      mensagem: `Alguém pesquisou por "${termo}" e não encontrou nenhum produto correspondente.`,
      link: '/produtor/dashboard',
    }))
  )
  if (erroInsercao) return NextResponse.json({ error: 'Não foi possível enviar o aviso.' }, { status: 500 })

  return NextResponse.json({ ok: true, avisados: produtores.length })
}
