import { after, NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { UUID_REGEX, criarNotificacao, emLotes } from '@/lib/notificacoesServidor'
import { previaMensagem } from '@/lib/previaMensagem'
import { erroServidor } from '@/lib/erroServidor'

/** Tudo o que difere entre o chat da cooperativa e o da comunidade. */
const GRUPOS = {
  cooperativa: {
    tabelaMensagens: 'mensagens_cooperativa',
    tabelaMembros: 'cooperativa_membros',
    tabelaGrupo: 'cooperativas',
    colunaGrupo: 'cooperativa_id',
    rotulo: 'cooperativa',
    link: (id: string) => `/perfil/cooperativa/mensagens?cooperativa=${id}`,
  },
  comunidade: {
    tabelaMensagens: 'mensagens_comunidade',
    tabelaMembros: 'comunidade_membros',
    tabelaGrupo: 'comunidades',
    colunaGrupo: 'comunidade_id',
    rotulo: 'comunidade',
    link: (id: string) => `/comunidades/${id}/mensagens`,
  },
} as const

/** Só se avisa de mensagens acabadas de enviar (evita reavisar mensagens antigas). */
const IDADE_MAXIMA_MS = 10 * 60 * 1000

// O Supabase devolve no máximo ~1000 linhas por pedido (max-rows), por isso os membros
// lêem-se por páginas. MAX_DESTINATARIOS protege o envio em grupos enormes.
const TAMANHO_PAGINA = 1000
const MAX_DESTINATARIOS = 2000

/**
 * Avisa os outros membros de uma cooperativa/comunidade de que há uma nova
 * mensagem no chat. Um pedido por mensagem (o browser não chama /api/notificar
 * uma vez por membro): o servidor descobre os membros com a service role.
 *
 * Exige sessão e uma mensagem REAL, escrita agora por quem pede, num grupo
 * de que essa pessoa é membro: o texto da notificação sai da própria mensagem,
 * nunca do pedido. Cada mensagem só pode ser notificada uma vez. Limitada por
 * pessoa (falha fechado); o email, que no máximo chega 3 vezes por hora a cada
 * membro de cada grupo, leva texto fixo (ver criarNotificacao).
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, servico } = sessao

  const corpo = await request.json().catch(() => null)
  const tipo: keyof typeof GRUPOS | null = corpo?.tipo === 'cooperativa' || corpo?.tipo === 'comunidade' ? corpo.tipo : null
  const mensagemId = typeof corpo?.mensagemId === 'string' ? corpo.mensagemId : ''
  if (!tipo || !UUID_REGEX.test(mensagemId)) {
    return NextResponse.json({ error: 'Dados em falta ou inválidos.' }, { status: 400 })
  }
  const grupo = GRUPOS[tipo]

  if (!(await dentroDoLimite(servico, `notificar-grupo:${user.id}`, 120, 3600, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }
  if (!(await dentroDoLimite(servico, `notificar-grupo-dia:${user.id}`, 1000, 86400, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos hoje. Tenta outra vez amanhã.' }, { status: 429 })
  }

  // A mensagem tem de existir, ser desta pessoa e ser recente.
  const { data: mensagem } = await servico
    .from(grupo.tabelaMensagens)
    .select(`id, autor_id, conteudo, criado_em, anexo_nome, ${grupo.colunaGrupo}`)
    .eq('id', mensagemId)
    .maybeSingle()
  const linha = mensagem as unknown as Record<string, string | null> | null
  const grupoId = linha?.[grupo.colunaGrupo]
  if (!linha || !grupoId || linha.autor_id !== user.id) {
    return NextResponse.json({ error: 'Mensagem não encontrada.' }, { status: 404 })
  }
  if (Date.now() - new Date(linha.criado_em as string).getTime() > IDADE_MAXIMA_MS) {
    return NextResponse.json({ error: 'Mensagem demasiado antiga para notificar.' }, { status: 400 })
  }

  // Quem escreve tem de ser membro (pode ter saído entretanto). Consulta exata por esta pessoa:
  // não depende do tamanho do grupo (antes procurava-a numa lista truncada e dava 403 a membros legítimos).
  const { data: sou, error: erroMembro } = await servico
    .from(grupo.tabelaMembros)
    .select('user_id')
    .eq(grupo.colunaGrupo, grupoId)
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()
  if (erroMembro) return erroServidor('notificar-grupo', erroMembro, 'Não foi possível verificar a participação no grupo.', 500)
  if (!sou) {
    return NextResponse.json({ error: 'Não és membro deste grupo.' }, { status: 403 })
  }

  // Destinatários: os outros membros, por páginas e com ordem estável (user_id).
  const destinatarios: string[] = []
  for (let de = 0; destinatarios.length <= MAX_DESTINATARIOS; de += TAMANHO_PAGINA) {
    const { data: pagina, error: erroPagina } = await servico
      .from(grupo.tabelaMembros)
      .select('user_id')
      .eq(grupo.colunaGrupo, grupoId)
      .neq('user_id', user.id)
      .order('user_id')
      .range(de, de + TAMANHO_PAGINA - 1)
    if (erroPagina) return erroServidor('notificar-grupo', erroPagina, 'Não foi possível obter os membros do grupo.', 500)
    const ids = ((pagina ?? []) as { user_id: string }[]).map((m) => m.user_id)
    destinatarios.push(...ids)
    if (ids.length < TAMANHO_PAGINA) break
  }
  if (destinatarios.length > MAX_DESTINATARIOS) {
    console.warn(`[notificar-grupo] grupo ${grupoId} com mais de ${MAX_DESTINATARIOS} membros: só os primeiros são avisados`)
    destinatarios.length = MAX_DESTINATARIOS
  }
  if (destinatarios.length === 0) return NextResponse.json({ ok: true, notificados: 0 })

  // Cada mensagem só dispara uma ronda de avisos (cliques repetidos, reenvios).
  if (!(await dentroDoLimite(servico, `notificar-grupo-msg:${mensagemId}`, 1, 86400, { falharFechado: true }))) {
    return NextResponse.json({ ok: true, notificados: 0, repetido: true })
  }

  const [{ data: perfil }, { data: dadosGrupo }] = await Promise.all([
    servico.from('perfis').select('nome_exibicao').eq('user_id', user.id).maybeSingle(),
    servico.from(grupo.tabelaGrupo).select('nome').eq('id', grupoId).maybeSingle(),
  ])
  const nome = (perfil?.nome_exibicao as string | undefined) || 'Alguém'
  const nomeGrupo = (dadosGrupo?.nome as string | undefined) || ''
  const dados = {
    tipo: 'nova_mensagem',
    titulo: `${nome} escreveu à ${grupo.rotulo} ${nomeGrupo}`.trim().slice(0, 200),
    mensagem: previaMensagem(linha.conteudo, linha.anexo_nome),
    link: grupo.link(grupoId),
  }

  // after(): o envio termina mesmo depois de a resposta seguir (na Vercel, trabalho pendente seria cortado).
  after(async () => {
    try {
      await emLotes(destinatarios, 10, (userId) =>
        criarNotificacao(
          servico,
          { ...dados, userId },
          { autorizarEmail: () => dentroDoLimite(servico, `notificar-grupo-email:${grupoId}:${userId}`, 3, 3600, { falharFechado: true }) }
        )
      )
    } catch (e) {
      console.error('Falha ao notificar o grupo:', e)
    }
  })

  return NextResponse.json({ ok: true, notificados: destinatarios.length })
}
