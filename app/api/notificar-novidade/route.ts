import { after, NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Avisa todos os utilizadores que ativaram uma categoria de
 * "novidades" (ex: novos produtos no Mercado). Corre no servidor,
 * com a service role key, porque precisa de ler as preferências de
 * TODOS os utilizadores subscritos — algo que quem despoleta o
 * evento (ex: um produtor a publicar um produto) nunca teria
 * permissão para fazer diretamente a partir do seu próprio browser.
 */
export async function POST(request: NextRequest) {
  const { categoria, excluirUserId, tipo, titulo, mensagem, link } = (await request.json()) as {
    categoria: string
    excluirUserId: string
    tipo: string
    titulo: string
    mensagem?: string
    link?: string
  }

  if (!categoria || !excluirUserId || !tipo || !titulo) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()

  const { data: subscritores } = await supabase
    .from('preferencias_notificacoes')
    .select(`user_id, push_ativado, ${categoria}_email, ${categoria}_push`)
    .eq(categoria, true)
    .neq('user_id', excluirUserId)

  if (!subscritores || subscritores.length === 0) {
    return NextResponse.json({ ok: true, avisados: 0 })
  }

  await supabase.from('notificacoes').insert(
    subscritores.map((s: any) => ({
      user_id: s.user_id,
      tipo,
      titulo,
      mensagem: mensagem || null,
      link: link || null,
    }))
  )

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

  const enviar = (rota: string, userId: string) =>
    fetch(`${baseUrl}/api/${rota}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, titulo, mensagem, link }),
    }).catch((erro) => console.error(`Falha ao chamar ${rota}:`, erro))

  // after() garante que os envios terminam mesmo depois de a resposta
  // ser devolvida (na Vercel, trabalho pendente sem isto pode ser cortado).
  after(async () => {
    const envios: Promise<unknown>[] = []
    for (const s of subscritores as any[]) {
      if (s[`${categoria}_email`] !== false) envios.push(enviar('enviar-email-notificacao', s.user_id))
      if (s.push_ativado && s[`${categoria}_push`] !== false) envios.push(enviar('enviar-push-notificacao', s.user_id))
    }
    await Promise.allSettled(envios)
  })

  return NextResponse.json({ ok: true, avisados: subscritores.length })
}
