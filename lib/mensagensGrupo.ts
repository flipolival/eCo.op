import type { SupabaseClient } from '@supabase/supabase-js'
import { listarMinhasComunidades } from '@/lib/comunidades'

export type TipoGrupo = 'cooperativa' | 'comunidade'

export type GrupoMensagens = {
  tipo: TipoGrupo
  id: string
  nome: string
  foto_url: string | null
  /** Página do chat de grupo. */
  href: string
}

/**
 * Cooperativas de que o utilizador é membro confirmado. Hoje cada perfil
 * só tem uma cooperativa (perfis.cooperativa_id), por isso a lista tem no
 * máximo um elemento, mas o resto da app já trata o caso de várias.
 */
export async function listarMinhasCooperativas(
  supabase: SupabaseClient,
  userId: string
): Promise<GrupoMensagens[]> {
  const { data: perfil } = await supabase
    .from('perfis')
    .select('cooperativa_id, cooperativa_confirmada, cooperativa_nome')
    .eq('user_id', userId)
    .maybeSingle()

  if (!perfil?.cooperativa_id || !perfil.cooperativa_confirmada) return []

  const { data: coop } = await supabase
    .from('cooperativas')
    .select('id, nome, foto_url')
    .eq('id', perfil.cooperativa_id)
    .maybeSingle()

  return [
    {
      tipo: 'cooperativa',
      id: perfil.cooperativa_id,
      nome: coop?.nome || perfil.cooperativa_nome || 'Cooperativa',
      foto_url: coop?.foto_url || null,
      href: '/perfil/cooperativa/mensagens',
    },
  ]
}

/** Comunidades de que o utilizador é membro. */
export async function listarMeusGruposComunidade(
  supabase: SupabaseClient,
  userId: string
): Promise<GrupoMensagens[]> {
  const comunidades = await listarMinhasComunidades(supabase, userId)
  return comunidades.map((c) => ({
    tipo: 'comunidade' as const,
    id: c.id,
    nome: c.nome,
    foto_url: c.foto_url || null,
    href: `/comunidades/${c.id}/mensagens`,
  }))
}

/**
 * Destino do botão "Falar com a cooperativa/comunidade": vai direto ao chat
 * se só houver um grupo, ou à lista de escolha se houver mais do que um.
 */
export function destinoFalarCom(tipo: TipoGrupo, grupos: GrupoMensagens[]): string | null {
  if (grupos.length === 0) return null
  if (grupos.length === 1) return grupos[0].href
  return `/mensagens/escolher/${tipo}`
}
