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
  resposta_pedido_circular: 'pedidos_circular',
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
 *
 * Delega tudo em /api/notificar-novidade: só o servidor, com a service
 * role key, tem permissão para ler as preferências de outros
 * utilizadores (quem despoleta o evento não tem).
 */
export async function enviarNotificacaoNovidade({
  categoria,
  tipo,
  titulo,
  mensagem,
  link,
}: {
  categoria: CategoriaNovidade
  /** Ignorado: o servidor exclui sempre quem faz o pedido (pela sessão). */
  excluirUserId?: string
  tipo: string
  titulo: string
  mensagem?: string
  link?: string
}) {
  try {
    await fetch('/api/notificar-novidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoria, tipo, titulo, mensagem, link }),
    })
  } catch {
    // Falha silenciosa: não deve bloquear a publicação por causa disto.
  }
}

/**
 * Cria uma notificação para o utilizador, delegando no servidor
 * (/api/notificar) a decisão de enviar por email/push. Isto é
 * necessário porque quem despoleta a notificação (ex: quem envia uma
 * mensagem, ou responde a um tópico) não tem permissão para ler as
 * preferências privadas do destinatário — só o servidor, com a
 * service role key, consegue.
 */
export async function enviarNotificacao({ userId, tipo, titulo, mensagem, link }: ParametrosNotificacao) {
  try {
    await fetch('/api/notificar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, tipo, titulo, mensagem, link }),
    })
  } catch {
    // Falha silenciosa: não deve bloquear a ação principal (enviar a
    // mensagem, publicar a resposta, etc.) por causa da notificação.
  }
}

/**
 * Avisa os outros membros de uma cooperativa/comunidade de que há uma nova
 * mensagem no chat. É UM pedido por mensagem: o servidor descobre os membros,
 * monta o texto a partir da própria mensagem (não do que o browser enviar) e
 * aplica as preferências de cada pessoa. Não usar enviarNotificacao em ciclo
 * por membro: esgota o limite de pedidos de /api/notificar em poucas mensagens.
 */
export async function enviarNotificacaoGrupo({ tipo, mensagemId }: { tipo: 'cooperativa' | 'comunidade'; mensagemId: string }) {
  try {
    await fetch('/api/notificar-grupo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, mensagemId }),
    })
  } catch {
    // Falha silenciosa: não deve bloquear o envio da mensagem.
  }
}
