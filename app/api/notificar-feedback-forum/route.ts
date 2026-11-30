import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const EMAIL_ADMIN = 'apoio@ecoop-app.com'
const NOME_CATEGORIA_FEEDBACK = 'feedback sobre a eco.op'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Chamado depois de criar um tópico no fórum. Se a categoria escolhida
 * for "Feedback sobre a eCo.op", avisa a conta de apoio
 * (apoio@ecoop-app.com) — dentro da app e por email — para que a
 * equipa não perca comentários/sugestões dos utilizadores.
 */
export async function POST(request: NextRequest) {
  const { topicoId } = await request.json()
  if (!topicoId) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const { data: topico } = await supabase
    .from('forum_topicos')
    .select('titulo, conteudo, categoria_id, forum_categorias(nome)')
    .eq('id', topicoId)
    .maybeSingle()

  const nomeCategoria = (topico as any)?.forum_categorias?.nome as string | undefined
  if (!topico || !nomeCategoria || nomeCategoria.trim().toLowerCase() !== NOME_CATEGORIA_FEEDBACK) {
    // Não é um tópico de feedback — nada a fazer.
    return NextResponse.json({ ok: true, notificado: false })
  }

  // Encontra a conta de apoio pelo email para lhe poder criar a
  // notificação dentro da app (a tabela notificacoes referencia
  // user_id, não email).
  // Percorre todas as páginas (antes só via os primeiros 1000 utilizadores).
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

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

  try {
    await fetch(`${baseUrl}/api/notificar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: contaApoio.id,
        tipo: 'feedback_forum',
        titulo: 'Novo feedback no fórum',
        mensagem: (topico as any).titulo,
        link: `/forum/${topicoId}`,
      }),
    })
  } catch {
    // Falha silenciosa: não deve bloquear a publicação do tópico.
  }

  return NextResponse.json({ ok: true, notificado: true })
}
