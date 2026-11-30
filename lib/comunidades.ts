import type { SupabaseClient } from '@supabase/supabase-js'
import type { Comunidade } from '@/lib/supabase'

export async function listarMinhasComunidades(
  supabase: SupabaseClient,
  userId: string
): Promise<Comunidade[]> {
  const { data } = await supabase
    .from('comunidade_membros')
    .select('comunidades(*)')
    .eq('user_id', userId)
    .order('entrou_em', { ascending: true })

  return (data || [])
    .map((linha: { comunidades: unknown }) => linha.comunidades as Comunidade)
    .filter(Boolean)
}

function gerarCodigoConvite(): string {
  const carateres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let codigo = ''
  for (let i = 0; i < 8; i++) {
    codigo += carateres[Math.floor(Math.random() * carateres.length)]
  }
  return codigo
}

export async function criarComunidade(
  supabase: SupabaseClient,
  userId: string,
  nome: string,
  descricao: string
): Promise<{ comunidade?: Comunidade; erro?: string }> {
  const { data: comunidade, error } = await supabase
    .from('comunidades')
    .insert({
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      criado_por: userId,
      codigo_convite: gerarCodigoConvite(),
    })
    .select('*')
    .single()

  if (error || !comunidade) {
    return { erro: error?.message || 'Não foi possível criar a comunidade.' }
  }

  const { error: erroMembro } = await supabase
    .from('comunidade_membros')
    .insert({ comunidade_id: comunidade.id, user_id: userId, e_admin: true })

  if (erroMembro) {
    return { erro: erroMembro.message }
  }

  return { comunidade: comunidade as Comunidade }
}

export async function entrarNaComunidade(
  supabase: SupabaseClient,
  userId: string,
  codigo: string
): Promise<{ comunidade?: Comunidade; erro?: string }> {
  const codigoLimpo = codigo.trim().toUpperCase()
  if (!codigoLimpo) return { erro: 'Indica um código de convite.' }

  const { data } = await supabase
    .rpc('obter_comunidade_por_codigo', { p_codigo: codigoLimpo })
    .maybeSingle()
  const comunidade = data as Comunidade | null

  if (!comunidade) return { erro: 'Código de convite inválido.' }

  const { error } = await supabase
    .from('comunidade_membros')
    .insert({ comunidade_id: comunidade.id, user_id: userId, codigo_usado: codigoLimpo })

  if (error) {
    if (error.code === '23505') return { erro: 'Já fazes parte desta comunidade.' }
    return { erro: error.message }
  }

  return { comunidade: comunidade as Comunidade }
}

export async function regenerarCodigoConvite(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<{ codigo?: string; erro?: string }> {
  const novoCodigo = gerarCodigoConvite()
  const { error } = await supabase
    .from('comunidades')
    .update({ codigo_convite: novoCodigo })
    .eq('id', comunidadeId)

  if (error) return { erro: error.message }
  return { codigo: novoCodigo }
}

export async function sairDaComunidade(
  supabase: SupabaseClient,
  userId: string,
  comunidadeId: string
): Promise<{ erro?: string }> {
  const { error } = await supabase
    .from('comunidade_membros')
    .delete()
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)

  if (error) return { erro: error.message }
  return {}
}

export async function obterComunidade(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<Comunidade | null> {
  const { data } = await supabase
    .from('comunidades')
    .select('*')
    .eq('id', comunidadeId)
    .maybeSingle()

  return (data as Comunidade) || null
}

export type MembroComunidade = {
  user_id: string
  nome_exibicao: string
  foto_url: string | null
  tipo: string
  entrou_em: string
  e_admin: boolean
}

export async function listarMembrosComunidade(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<MembroComunidade[]> {
  const { data: membros } = await supabase
    .from('comunidade_membros')
    .select('user_id, entrou_em, e_admin')
    .eq('comunidade_id', comunidadeId)
    .order('entrou_em', { ascending: true })

  const lista = membros || []
  if (lista.length === 0) return []

  type LinhaMembro = { user_id: string; entrou_em: string; e_admin: boolean | null }
  type PerfilMembro = { user_id: string; nome_exibicao: string | null; foto_url: string | null; tipo: string | null }

  const ids = lista.map((m: LinhaMembro) => m.user_id)
  const { data: perfis } = await supabase
    .from('perfis')
    .select('user_id, nome_exibicao, foto_url, tipo')
    .in('user_id', ids)
  const mapa = new Map((perfis || []).map((p: PerfilMembro): [string, PerfilMembro] => [p.user_id, p]))

  return lista.map((m: LinhaMembro) => ({
    user_id: m.user_id,
    entrou_em: m.entrou_em,
    e_admin: !!m.e_admin,
    nome_exibicao: mapa.get(m.user_id)?.nome_exibicao || 'Utilizador',
    foto_url: mapa.get(m.user_id)?.foto_url || null,
    tipo: mapa.get(m.user_id)?.tipo || 'consumidor',
  }))
}

export async function atualizarComunidade(
  supabase: SupabaseClient,
  comunidadeId: string,
  dados: { nome: string; descricao: string; fotoUrl?: string | null }
): Promise<{ erro?: string }> {
  const atualizacao: Record<string, unknown> = {
    nome: dados.nome.trim(),
    descricao: dados.descricao.trim() || null,
  }
  if (dados.fotoUrl !== undefined) atualizacao.foto_url = dados.fotoUrl

  const { error } = await supabase.from('comunidades').update(atualizacao).eq('id', comunidadeId)

  if (error) return { erro: error.message }
  return {}
}

/**
 * Elimina a comunidade (só administradores conseguem — a política de RLS
 * "Administradores apagam a comunidade" garante-o). Apaga também os membros e as
 * mensagens da comunidade (on delete cascade). As publicações partilhadas com
 * ela deixam apenas de aparecer aos seus membros; continuam a existir.
 */
export async function apagarComunidade(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<{ erro?: string }> {
  const { data, error } = await supabase.from('comunidades').delete().eq('id', comunidadeId).select('id')

  if (error) return { erro: error.message }
  // Sem erro mas sem linhas apagadas = sem permissão (RLS) ou já não existe.
  if (!data || data.length === 0) return { erro: 'Não foi possível eliminar a comunidade.' }
  return {}
}

/**
 * Verdadeiro se a pessoa for administradora da comunidade (comunidade_membros.e_admin).
 */
export async function souAdminDaComunidade(
  supabase: SupabaseClient,
  comunidadeId: string,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('comunidade_membros')
    .select('e_admin')
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)
    .maybeSingle()
  return !!data?.e_admin
}

/**
 * Nomeia um membro como administrador. Qualquer administrador da comunidade
 * consegue — a política de RLS "Administradores nomeiam administradores"
 * garante-o. Destituir só o administrador geral pode (rota
 * /api/comunidade/destituir-admin).
 */
export async function definirAdministradorComunidade(
  supabase: SupabaseClient,
  comunidadeId: string,
  userId: string,
  eAdmin: boolean
): Promise<{ erro?: string }> {
  const { data, error } = await supabase
    .from('comunidade_membros')
    .update({ e_admin: eAdmin })
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)
    .select('user_id')

  if (error) return { erro: error.message }
  if (!data || data.length === 0) return { erro: 'Não foi possível alterar a administração.' }
  return {}
}

/**
 * Remove um membro da comunidade. Os administradores removem membros que não
 * sejam administradores (RLS).
 */
export async function removerMembroComunidade(
  supabase: SupabaseClient,
  comunidadeId: string,
  userId: string
): Promise<{ erro?: string }> {
  const { data, error } = await supabase
    .from('comunidade_membros')
    .delete()
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)
    .select('user_id')

  if (error) return { erro: error.message }
  if (!data || data.length === 0) return { erro: 'Não foi possível remover este membro.' }
  return {}
}
