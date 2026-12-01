import type { SupabaseClient } from '@supabase/supabase-js'
import type { CandidaturaJeira, Perfil, PontoMapa, ProjetoJeira, TarefaJeira } from '@/lib/supabase'
import { formatarData } from '@/lib/formatarData'

export const RAMOS_JEIRA = [
  { valor: 'alimentacao', nome: 'Alimentação', emoji: '🌾' },
  { valor: 'agua', nome: 'Água', emoji: '💧' },
  { valor: 'habitacao', nome: 'Construção e Habitação', emoji: '🏠' },
  { valor: 'saude', nome: 'Saúde', emoji: '🩺' },
  { valor: 'educacao', nome: 'Educação', emoji: '📚' },
  { valor: 'energia', nome: 'Energia', emoji: '⚡' },
  { valor: 'transporte', nome: 'Transporte', emoji: '🚲' },
  { valor: 'comunicacao', nome: 'Comunicação', emoji: '📡' },
  { valor: 'outro', nome: 'Outro', emoji: '✳️' },
] as const

export const ESTADOS_JEIRA = [
  { valor: 'aberto', nome: 'Aberto a candidaturas' },
  { valor: 'em_curso', nome: 'Em curso' },
  { valor: 'concluido', nome: 'Concluído' },
  { valor: 'cancelado', nome: 'Cancelado' },
] as const

// t() é o tradutor de lib/i18n.tsx (obtido via useLocale()). Passar t()
// permite mostrar o nome do ramo/estado no idioma atual; sem t(), cai
// para o nome em português por omissão (comportamento anterior).
export function nomeDoRamo(valor: string, t?: (chave: string) => string): string {
  if (t) return t(`ramo.${valor}`)
  return RAMOS_JEIRA.find((r) => r.valor === valor)?.nome || valor
}

export function emojiDoRamo(valor: string): string {
  return RAMOS_JEIRA.find((r) => r.valor === valor)?.emoji || '✳️'
}

export function nomeDoEstado(valor: string, t?: (chave: string) => string): string {
  if (t) return t(`estadojeira.${valor}`)
  return ESTADOS_JEIRA.find((e) => e.valor === valor)?.nome || valor
}

// Mostra a data de uma ajudada, com o intervalo completo quando dura
// vários dias (prazo = data de início, data_fim = data de fim opcional).
export function intervaloDatas(
  prazo: string,
  dataFim: string | null,
  horaInicio?: string | null,
  horaFim?: string | null
): string {
  // A base de dados devolve "HH:MM:SS"; mostramos só "HH:MM".
  const hi = horaInicio ? horaInicio.slice(0, 5) : ''
  const hf = hi && horaFim ? horaFim.slice(0, 5) : ''
  const inicio = formatarData(prazo)
  if (!dataFim || dataFim === prazo) {
    if (!hi) return inicio
    return hf ? `${inicio}, ${hi} – ${hf}` : `${inicio}, ${hi}`
  }
  const fim = formatarData(dataFim)
  return `${inicio}${hi ? ' ' + hi : ''} — ${fim}${hf ? ' ' + hf : ''}`
}

type FiltrosProjetos = {
  ramo?: string
  comunidadeId?: string | null
  /** Ids dos membros de uma cooperativa: só as Ajudadas exclusivas dela. */
  cooperativaMembros?: string[] | null
  apenasAtivos?: boolean
}

export async function listarProjetosJeira(
  supabase: SupabaseClient,
  filtros: FiltrosProjetos = {}
): Promise<ProjetoJeira[]> {
  let query = supabase.from('jeira_projetos').select('*').order('criado_em', { ascending: false })

  if (filtros.ramo) query = query.eq('ramo', filtros.ramo)
  if (filtros.comunidadeId) query = query.contains('partilha_comunidades', [filtros.comunidadeId])
  if (filtros.cooperativaMembros) query = query.eq('visivel_apenas_cooperativa', true).in('criado_por', filtros.cooperativaMembros)
  if (filtros.apenasAtivos) query = query.in('estado', ['aberto', 'em_curso'])

  const { data } = await query
  let lista = (data as ProjetoJeira[]) || []

  const ids = [...new Set(lista.map((p) => p.criado_por))]
  if (ids.length > 0) {
    const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', ids)
    const mapa = new Map((perfis || []).map((p: Perfil): [string, Perfil] => [p.user_id, p]))
    lista = lista.map((p) => ({ ...p, perfis: mapa.get(p.criado_por) }))
  }

  return lista
}

export async function obterProjetoJeira(supabase: SupabaseClient, id: string): Promise<ProjetoJeira | null> {
  const { data } = await supabase.from('jeira_projetos').select('*').eq('id', id).maybeSingle()
  if (!data) return null

  const { data: perfil } = await supabase.from('perfis').select('*').eq('user_id', data.criado_por).maybeSingle()
  return { ...(data as ProjetoJeira), perfis: perfil || undefined }
}

export async function criarProjetoJeira(
  supabase: SupabaseClient,
  userId: string,
  dados: {
    titulo: string
    descricao: string
    ramo: string
    vagas: number
    prazo: string | null
    dataFim: string | null
    horaInicio?: string | null
    horaFim?: string | null
    localizacao: string
    ponto: PontoMapa | null
    partilhaMundo: boolean
    partilhaComunidades: string[]
    partilhaCooperativa: boolean
    /** URLs das fotos já enviadas. Só vai para a base de dados se houver fotos. */
    fotosUrls?: string[]
  }
): Promise<{ projeto?: ProjetoJeira; erro?: string }> {
  const { data, error } = await supabase
    .from('jeira_projetos')
    .insert({
      criado_por: userId,
      partilha_mundo: dados.partilhaMundo,
      partilha_comunidades: dados.partilhaMundo ? [] : dados.partilhaComunidades,
      visivel_apenas_cooperativa: dados.partilhaMundo ? false : dados.partilhaCooperativa,
      titulo: dados.titulo.trim(),
      descricao: dados.descricao.trim() || null,
      ramo: dados.ramo,
      vagas: dados.vagas,
      prazo: dados.prazo || null,
      data_fim: dados.prazo ? dados.dataFim || null : null,
      hora_inicio: dados.prazo ? dados.horaInicio || null : null,
      hora_fim: dados.prazo && dados.horaInicio ? dados.horaFim || null : null,
      localizacao: dados.localizacao.trim() || null,
      regiao: dados.ponto ? [dados.ponto] : null,
      ...(dados.fotosUrls && dados.fotosUrls.length > 0 ? { fotos_urls: dados.fotosUrls } : {}),
    })
    .select('*')
    .single()

  if (error || !data) return { erro: error?.message || 'Não foi possível criar o projeto.' }
  return { projeto: data as ProjetoJeira }
}

export async function atualizarProjetoJeira(
  supabase: SupabaseClient,
  projetoId: string,
  dados: {
    titulo: string
    descricao: string
    ramo: string
    vagas: number
    prazo: string | null
    dataFim: string | null
    horaInicio?: string | null
    horaFim?: string | null
    localizacao: string
    ponto: PontoMapa | null
    estado: string
    /** Lista final de fotos. Se vier undefined, as fotos não são alteradas. */
    fotosUrls?: string[]
  }
): Promise<{ erro?: string }> {
  const { error } = await supabase
    .from('jeira_projetos')
    .update({
      titulo: dados.titulo.trim(),
      descricao: dados.descricao.trim() || null,
      ramo: dados.ramo,
      vagas: dados.vagas,
      prazo: dados.prazo || null,
      data_fim: dados.prazo ? dados.dataFim || null : null,
      hora_inicio: dados.prazo ? dados.horaInicio || null : null,
      hora_fim: dados.prazo && dados.horaInicio ? dados.horaFim || null : null,
      localizacao: dados.localizacao.trim() || null,
      regiao: dados.ponto ? [dados.ponto] : null,
      estado: dados.estado,
      ...(dados.fotosUrls ? { fotos_urls: dados.fotosUrls } : {}),
    })
    .eq('id', projetoId)

  if (error) return { erro: error.message }
  return {}
}

export async function eliminarProjetoJeira(supabase: SupabaseClient, projetoId: string): Promise<{ erro?: string }> {
  const { error } = await supabase.from('jeira_projetos').delete().eq('id', projetoId)
  if (error) return { erro: error.message }
  return {}
}

export async function listarTarefasJeira(supabase: SupabaseClient, projetoId: string): Promise<TarefaJeira[]> {
  const { data } = await supabase
    .from('jeira_tarefas')
    .select('*')
    .eq('projeto_id', projetoId)
    .order('criado_em', { ascending: true })
  return (data as TarefaJeira[]) || []
}

export async function criarTarefaJeira(
  supabase: SupabaseClient,
  projetoId: string,
  titulo: string
): Promise<{ erro?: string }> {
  const { error } = await supabase.from('jeira_tarefas').insert({ projeto_id: projetoId, titulo: titulo.trim() })
  if (error) return { erro: error.message }
  return {}
}

export async function alternarTarefaJeira(
  supabase: SupabaseClient,
  tarefaId: string,
  concluida: boolean
): Promise<{ erro?: string }> {
  const { error } = await supabase.from('jeira_tarefas').update({ concluida }).eq('id', tarefaId)
  if (error) return { erro: error.message }
  return {}
}

export async function eliminarTarefaJeira(supabase: SupabaseClient, tarefaId: string): Promise<{ erro?: string }> {
  const { error } = await supabase.from('jeira_tarefas').delete().eq('id', tarefaId)
  if (error) return { erro: error.message }
  return {}
}

export async function listarCandidaturasJeira(
  supabase: SupabaseClient,
  projetoId: string
): Promise<CandidaturaJeira[]> {
  const { data } = await supabase
    .from('jeira_candidaturas')
    .select('*')
    .eq('projeto_id', projetoId)
    .order('criado_em', { ascending: true })

  let lista = (data as CandidaturaJeira[]) || []
  const ids = [...new Set(lista.map((c) => c.user_id).filter((id): id is string => !!id))]
  if (ids.length > 0) {
    const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', ids)
    const mapa = new Map((perfis || []).map((p: Perfil): [string, Perfil] => [p.user_id, p]))
    lista = lista.map((c) => ({ ...c, perfis: c.user_id ? mapa.get(c.user_id) : undefined }))
  }
  return lista
}

export async function candidatarJeira(
  supabase: SupabaseClient,
  projetoId: string,
  mensagem: string,
  identidade: { userId: string } | { nomeConvidado: string; emailConvidado: string }
): Promise<{ erro?: string }> {
  const dadosIdentidade =
    'userId' in identidade
      ? { user_id: identidade.userId }
      : { user_id: null, nome_convidado: identidade.nomeConvidado.trim(), email_convidado: identidade.emailConvidado.trim() }

  const { error } = await supabase
    .from('jeira_candidaturas')
    .insert({ projeto_id: projetoId, mensagem: mensagem.trim() || null, ...dadosIdentidade })

  if (error) {
    if (error.code === '23505') return { erro: 'Já te candidataste a este projeto.' }
    return { erro: error.message }
  }
  return {}
}

export async function atualizarEstadoCandidaturaJeira(
  supabase: SupabaseClient,
  candidaturaId: string,
  estado: string
): Promise<{ erro?: string }> {
  const { error } = await supabase.from('jeira_candidaturas').update({ estado }).eq('id', candidaturaId)
  if (error) return { erro: error.message }
  return {}
}

export async function retirarCandidaturaJeira(
  supabase: SupabaseClient,
  userId: string,
  candidaturaId: string
): Promise<{ erro?: string }> {
  const { error } = await supabase
    .from('jeira_candidaturas')
    .delete()
    .eq('id', candidaturaId)
    .eq('user_id', userId)

  if (error) return { erro: error.message }
  return {}
}

export async function listarMinhasCandidaturasJeira(
  supabase: SupabaseClient,
  userId: string
): Promise<CandidaturaJeira[]> {
  const { data } = await supabase
    .from('jeira_candidaturas')
    .select('*')
    .eq('user_id', userId)
    .order('criado_em', { ascending: false })

  let lista = (data as CandidaturaJeira[]) || []
  const ids = [...new Set(lista.map((c) => c.projeto_id))]
  if (ids.length > 0) {
    const { data: projetos } = await supabase.from('jeira_projetos').select('*').in('id', ids)
    const mapa = new Map((projetos || []).map((p: ProjetoJeira): [string, ProjetoJeira] => [p.id, p]))
    lista = lista.map((c) => ({ ...c, jeira_projetos: mapa.get(c.projeto_id) }))
  }
  return lista
}

export async function contarProjetosAtivosPorRamo(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<Record<string, number>> {
  const { data } = await supabase
    .from('jeira_projetos')
    .select('ramo')
    .contains('partilha_comunidades', [comunidadeId])
    .in('estado', ['aberto', 'em_curso'])

  const contagem: Record<string, number> = {}
  for (const r of RAMOS_JEIRA) contagem[r.valor] = 0
  for (const linha of data || []) {
    const ramo = (linha as { ramo: string }).ramo
    contagem[ramo] = (contagem[ramo] || 0) + 1
  }
  return contagem
}
