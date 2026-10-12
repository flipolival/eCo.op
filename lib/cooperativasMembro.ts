import type { SupabaseClient } from '@supabase/supabase-js'

export type MinhaCooperativa = {
  id: string
  nome: string
  descricao: string | null
  foto_url: string | null
  coberto: boolean
}

/**
 * Cooperativas de que a pessoa é membro confirmado (tabela cooperativa_membros),
 * da mais antiga para a mais recente.
 */
export async function listarCooperativasDoMembro(supabase: SupabaseClient, userId: string): Promise<MinhaCooperativa[]> {
  const { data } = await supabase
    .from('cooperativa_membros')
    .select('coberto, criado_em, cooperativas(id, nome, descricao, foto_url)')
    .eq('user_id', userId)
    .order('criado_em', { ascending: true })

  type Linha = { coberto: boolean; cooperativas: { id: string; nome: string; descricao: string | null; foto_url: string | null } | { id: string; nome: string; descricao: string | null; foto_url: string | null }[] | null }
  const linhas = (data as unknown as Linha[]) || []
  const lista: MinhaCooperativa[] = []
  for (const l of linhas) {
    const c = Array.isArray(l.cooperativas) ? l.cooperativas[0] : l.cooperativas
    if (c) lista.push({ ...c, coberto: !!l.coberto })
  }
  return lista
}

/** Esta pessoa é membro confirmado desta cooperativa? */
export async function ehMembroConfirmado(supabase: SupabaseClient, userId: string, cooperativaId: string): Promise<boolean> {
  const { data } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id')
    .eq('user_id', userId)
    .eq('cooperativa_id', cooperativaId)
    .maybeSingle()
  return !!data
}

/**
 * Escolhe a cooperativa a usar numa página que serve para várias: a pedida no
 * endereço (?cooperativa=ID), se a pessoa for membro dela; senão, a primeira.
 */
export function escolherCooperativa(lista: MinhaCooperativa[], pedida: string | null): MinhaCooperativa | null {
  return lista.find((c) => c.id === pedida) || lista[0] || null
}
