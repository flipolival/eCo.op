import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { CATEGORIA_POR_TIPO_NOVIDADE, criarNotificacaoNovidade, limparTexto, linkInterno } from '@/lib/notificacoesServidor'

// Cada aviso chega a TODAS as pessoas subscritas: limita-se quantos uma
// mesma pessoa pode lançar por hora.
const MAX_POR_HORA = 20

/**
 * Avisa todos os utilizadores que ativaram uma categoria de "novidades"
 * (ex.: novos produtos no Mercado). Corre no servidor porque precisa de ler
 * as preferências de TODOS os subscritos.
 *
 * Exige sessão; a pessoa a excluir é sempre quem faz o pedido; a categoria
 * e o tipo só podem ser pares conhecidos (CATEGORIA_POR_TIPO_NOVIDADE); o
 * link tem de ser um caminho dentro da app.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const categoria = typeof corpo?.categoria === 'string' ? corpo.categoria : ''
  const tipo = typeof corpo?.tipo === 'string' ? corpo.tipo : ''
  const titulo = limparTexto(corpo?.titulo, 150)
  const mensagem = limparTexto(corpo?.mensagem, 500)
  const link = linkInterno(corpo?.link)

  if (!titulo || !tipo || !categoria) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }
  const categoriaDoTipo = CATEGORIA_POR_TIPO_NOVIDADE[tipo]
  if (!categoriaDoTipo || categoriaDoTipo !== categoria) {
    return NextResponse.json({ error: 'Tipo ou categoria inválidos.' }, { status: 400 })
  }

  if (!(await dentroDoLimite(supabase, `novidade:${user.id}`, MAX_POR_HORA, 3600))) {
    return respostaLimite()
  }

  const avisados = await criarNotificacaoNovidade(supabase, {
    categoria: categoriaDoTipo,
    excluirUserId: user.id,
    tipo,
    titulo,
    mensagem,
    link,
  })

  return NextResponse.json({ ok: true, avisados })
}
