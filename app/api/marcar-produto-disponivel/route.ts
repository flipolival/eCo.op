import { after, NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { criarNotificacao, limparTexto } from '@/lib/notificacoesServidor'

/**
 * Marca como "disponível" os avisos pendentes de um termo (tabela
 * avisos_produtos). Substitui o update feito diretamente pelo browser: a RLS
 * deixou de ter uma política de UPDATE (antes era `using (true)`, o que
 * deixava qualquer pessoa alterar qualquer aviso).
 *
 * Só um produtor aprovado pode marcar; quem marca é sempre quem tem a sessão
 * (nunca um id enviado pelo cliente) e só mudam os 3 campos esperados, apenas
 * nos avisos ainda pendentes desse termo. As notificações a quem pediu o
 * produto são criadas aqui, no servidor (o tipo 'produto_disponivel' já não
 * pode ser pedido pelo browser a /api/notificar).
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const termo = limparTexto(corpo?.termo, 100)
  if (!termo) return NextResponse.json({ error: 'Termo inválido.' }, { status: 400 })

  const { data: produtor } = await supabase
    .from('produtores')
    .select('id')
    .eq('user_id', user.id)
    .eq('aprovado', true)
    .maybeSingle()
  if (!produtor) {
    return NextResponse.json({ error: 'Só produtores aprovados podem marcar um produto como disponível.' }, { status: 403 })
  }

  if (!(await dentroDoLimite(supabase, `marcar-aviso:${user.id}`, 60, 3600))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }

  const { data, error } = await supabase
    .from('avisos_produtos')
    .update({
      estado: 'disponivel',
      marcado_disponivel_por: user.id,
      marcado_disponivel_em: new Date().toISOString(),
    })
    .eq('termo', termo)
    .eq('estado', 'pendente')
    .select('user_id')

  if (error) return NextResponse.json({ error: 'Não foi possível marcar o produto como disponível.' }, { status: 500 })

  const utilizadores = Array.from(new Set((data ?? []).map((a: { user_id: string }) => a.user_id)))
  const termoSeguro = termo.replace(/["“”\n\r]+/g, ' ').replace(/\s+/g, ' ').trim()

  // after() garante que as notificações terminam mesmo depois de a resposta sair.
  after(async () => {
    for (const userId of utilizadores) {
      try {
        await criarNotificacao(supabase, {
          userId,
          tipo: 'produto_disponivel',
          titulo: 'Um produto que procuraste já está disponível!',
          mensagem: `"${termoSeguro}" já foi publicado por um produtor / prestador. Vai ver ao Mercado.`,
          link: '/produtos',
        })
      } catch (e) {
        console.error('Falha ao notificar produto disponível:', e)
      }
    }
  })

  return NextResponse.json({ ok: true, avisados: utilizadores.length })
}
