import { createClient } from '@/lib/supabase'

/**
 * Cada tipo de notificação que a app pode gerar pertence a uma das 4
 * categorias que o utilizador pode ligar/desligar em /perfil/notificacoes.
 */
const CATEGORIA_POR_TIPO: Record<
  string,
  'pedidos_servicos' | 'pedidos_biblioteca' | 'pedidos_circular' | 'encomendas_mercado' | 'forum' | 'comentarios' | 'mensagens'
> = {
  pedido_troca_boletos: 'pedidos_servicos',
  resposta_pedido_servico: 'pedidos_servicos',
  estado_troca_boletos: 'pedidos_servicos',
  pedido_emprestimo: 'pedidos_biblioteca',
  resposta_pedido_biblioteca: 'pedidos_biblioteca',
  estado_emprestimo: 'pedidos_biblioteca',
  pedido_troca_circular: 'pedidos_circular',
  estado_troca_circular: 'pedidos_circular',
  nova_encomenda: 'encomendas_mercado',
  estado_encomenda: 'encomendas_mercado',
  resposta_topico: 'forum',
  comentario_produtor: 'comentarios',
  comentario_cliente: 'comentarios',
  nova_mensagem: 'mensagens',
}

type ParametrosNotificacao = {
  userId: string
  tipo: string
  titulo: string
  mensagem?: string
  link?: string
}

type CategoriaNovidade = 'novos_produtos' | 'novos_servicos' | 'novos_itens_biblioteca' | 'novos_materiais_circulares'

/**
 * Avisa todos os utilizadores que subscreveram uma categoria de "novidades"
 * (novos produtos, serviços/pedidos, ou itens/pedidos da biblioteca) — ao
 * contrário de enviarNotificacao, esta função é para um evento com muitos
 * destinatários em vez de um só. Estas categorias vêm desligadas por
 * omissão, por isso só notifica quem tiver explicitamente ativado.
 */
export async function enviarNotificacaoNovidade({
  categoria,
  excluirUserId,
  tipo,
  titulo,
  mensagem,
  link,
}: {
  categoria: CategoriaNovidade
  excluirUserId: string
  tipo: string
  titulo: string
  mensagem?: string
  link?: string
}) {
  const supabase = createClient()

  const { data: subscritores } = await supabase
    .from('preferencias_notificacoes')
    .select('user_id, email_ativado, push_ativado')
    .eq(categoria, true)
    .neq('user_id', excluirUserId)

  if (!subscritores || subscritores.length === 0) return

  await supabase.from('notificacoes').insert(
    subscritores.map((s) => ({
      user_id: s.user_id,
      tipo,
      titulo,
      mensagem: mensagem || null,
      link: link || null,
    }))
  )

  for (const s of subscritores) {
    if (s.email_ativado) {
      fetch('/api/enviar-email-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: s.user_id, titulo, mensagem, link }),
      }).catch(() => {})
    }
    if (s.push_ativado) {
      fetch('/api/enviar-push-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: s.user_id, titulo, mensagem, link }),
      }).catch(() => {})
    }
  }
}

/**
 * Cria uma notificação para o utilizador, mas só se ele não tiver
 * desligado a categoria correspondente nas suas preferências. Se o
 * utilizador tiver ativado o envio por email, tenta também enviar
 * (ver nota em app/api/enviar-email-notificacao/route.ts sobre a
 * necessidade de configurar um serviço de email real).
 */
export async function enviarNotificacao({ userId, tipo, titulo, mensagem, link }: ParametrosNotificacao) {
  const supabase = createClient()
  const categoria = CATEGORIA_POR_TIPO[tipo]

  if (categoria) {
    const { data: preferencias } = await supabase
      .from('preferencias_notificacoes')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()

    // Sem registo de preferências ainda = valores por omissão (tudo ativado).
    if (preferencias && preferencias[categoria] === false) {
      return
    }

    if (preferencias?.email_ativado) {
      fetch('/api/enviar-email-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, titulo, mensagem, link }),
      }).catch(() => {
        // Falha silenciosa: a notificação dentro da app já foi criada,
        // o email é um extra e não deve bloquear o resto do fluxo.
      })
    }

    if (preferencias?.push_ativado) {
      fetch('/api/enviar-push-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, titulo, mensagem, link }),
      }).catch(() => {
        // Falha silenciosa, pela mesma razão do email acima.
      })
    }
  }

  await supabase.from('notificacoes').insert({
    user_id: userId,
    tipo,
    titulo,
    mensagem: mensagem || null,
    link: link || null,
  })
}
