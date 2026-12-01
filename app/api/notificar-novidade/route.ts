import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { CATEGORIA_POR_TIPO_NOVIDADE, criarNotificacaoNovidade, limparTexto, linkInterno } from '@/lib/notificacoesServidor'

/**
 * Avisa todos os utilizadores que ativaram uma categoria de "novidades"
 * (ex: novos produtos no Mercado). Corre no servidor, com a service role,
 * porque precisa de ler as preferências de TODOS os subscritos.
 *
 * Exige sessão. A categoria vem sempre do tipo (nunca do pedido), quem pede
 * é excluído pela sessão, o texto é limpo e só se aceitam links internos.
 * Limitada por pessoa (falha fechado). O email e o push levam texto fixo por
 * tipo (TEXTO_FIXO_POR_TIPO); o texto do pedido só aparece dentro da app.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => null)
  const tipo = typeof corpo?.tipo === 'string' ? corpo.tipo : ''
  const categoria = CATEGORIA_POR_TIPO_NOVIDADE[tipo]
  const titulo = limparTexto(corpo?.titulo, 200)

  if (!categoria || !titulo) {
    return NextResponse.json({ error: 'Dados em falta ou inválidos.' }, { status: 400 })
  }

  if (!(await dentroDoLimite(supabase, `novidade:${user.id}`, 30, 3600, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }
  if (!(await dentroDoLimite(supabase, `novidade-dia:${user.id}`, 100, 86400, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos hoje. Tenta outra vez amanhã.' }, { status: 429 })
  }

  const avisados = await criarNotificacaoNovidade(supabase, {
    categoria,
    excluirUserId: user.id,
    tipo,
    titulo,
    mensagem: limparTexto(corpo?.mensagem, 1000),
    link: linkInterno(corpo?.link),
  })

  return NextResponse.json({ ok: true, avisados })
}
