import { after, NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const CATEGORIA_POR_TIPO: Record<string, string> = {
  pedido_troca_boletos: 'pedidos_servicos',
  resposta_pedido_servico: 'pedidos_servicos',
  estado_troca_boletos: 'pedidos_servicos',
  pedido_emprestimo: 'pedidos_biblioteca',
  resposta_pedido_biblioteca: 'pedidos_biblioteca',
  estado_emprestimo: 'pedidos_biblioteca',
  pedido_troca_circular: 'pedidos_circular',
  estado_troca_circular: 'pedidos_circular',
  resposta_pedido_circular: 'pedidos_circular',
  nova_encomenda: 'encomendas_mercado',
  estado_encomenda: 'encomendas_mercado',
  resposta_topico: 'forum',
  comentario_produtor: 'comentarios',
  comentario_cliente: 'comentarios',
  nova_mensagem: 'mensagens',
  boletos_desvalorizado: 'boletos',
}

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Cria a notificação dentro da app e, se as preferências do
 * DESTINATÁRIO o permitirem, despacha também o email e/ou o push.
 *
 * Importante: isto corre no servidor, com a service role key — só
 * assim é possível ler as preferências de outra pessoa (quem
 * despoleta a notificação, ex: quem envia uma mensagem, não tem
 * permissão para ler as preferências privadas do destinatário; só o
 * servidor, com a service role, consegue).
 */
export async function POST(request: NextRequest) {
  const { userId, tipo, titulo, mensagem, link } = await request.json()

  if (!userId || !tipo || !titulo) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()
  const categoria = CATEGORIA_POR_TIPO[tipo]

  let preferencias: any = null
  if (categoria) {
    const { data } = await supabase
      .from('preferencias_notificacoes')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    preferencias = data
  }

  // Sem registo de preferências ainda = valores por omissão (categorias
  // principais ativadas; email/push desligados, porque são opt-in).
  const categoriaDesativada = categoria && preferencias && preferencias[categoria] === false

  if (!categoriaDesativada) {
    await supabase.from('notificacoes').insert({
      user_id: userId,
      tipo,
      titulo,
      mensagem: mensagem || null,
      link: link || null,
    })

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

    // O envio de email/push depende só da preferência específica desta
    // categoria+canal — por omissão (sem registo ainda) assume-se "sim".
    const emailPermitidoNestaCategoria = !categoria || preferencias?.[`${categoria}_email`] !== false
    const pushPermitidoNestaCategoria = !categoria || preferencias?.[`${categoria}_push`] !== false

    const corpo = JSON.stringify({ userId, titulo, mensagem, link })
    const enviar = (rota: string) =>
      fetch(`${baseUrl}/api/${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: corpo,
      }).catch((erro) => console.error(`Falha ao chamar ${rota}:`, erro))

    // after() garante que o envio termina mesmo depois de a resposta
    // ser devolvida (na Vercel, trabalho pendente sem isto pode ser cortado).
    after(async () => {
      const envios: Promise<unknown>[] = []
      if (emailPermitidoNestaCategoria) envios.push(enviar('enviar-email-notificacao'))
      if (preferencias?.push_ativado && pushPermitidoNestaCategoria) envios.push(enviar('enviar-push-notificacao'))
      await Promise.allSettled(envios)
    })
  }

  return NextResponse.json({ ok: true })
}
