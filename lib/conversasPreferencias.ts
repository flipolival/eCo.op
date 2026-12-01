import type { SupabaseClient } from '@supabase/supabase-js'

export type TipoConversa = 'direta' | 'cooperativa' | 'comunidade'

/** Estado, para a pessoa, de uma conversa (ver migration_conversas_preferencias.sql). */
export type PreferenciaConversa = {
  favorita: boolean
  arquivada: boolean
  /** Marcada à mão como "não lida". */
  nao_lida: boolean
  /** Conversa apagada só para esta pessoa: só contam mensagens posteriores. */
  limpa_ate: string | null
}

export const PREFERENCIA_VAZIA: PreferenciaConversa = {
  favorita: false,
  arquivada: false,
  nao_lida: false,
  limpa_ate: null,
}

/** Chave da conversa na tabela: "direta:<id>", "cooperativa:<id>" ou "comunidade:<id>". */
export function chaveConversa(tipo: TipoConversa, id: string): string {
  return `${tipo}:${id}`
}

/** Preferências de todas as conversas da pessoa. Se a tabela ainda não existir, devolve vazio. */
export async function carregarPreferencias(
  supabase: SupabaseClient,
  userId: string
): Promise<Map<string, PreferenciaConversa>> {
  const mapa = new Map<string, PreferenciaConversa>()
  const { data, error } = await supabase
    .from('conversas_preferencias')
    .select('chave, favorita, arquivada, nao_lida, limpa_ate')
    .eq('user_id', userId)
  if (error || !data) return mapa
  for (const l of data as (PreferenciaConversa & { chave: string })[]) {
    mapa.set(l.chave, { favorita: l.favorita, arquivada: l.arquivada, nao_lida: l.nao_lida, limpa_ate: l.limpa_ate })
  }
  return mapa
}

/** Grava (cria ou substitui) o estado de uma conversa. true se correu bem. */
export async function guardarPreferencia(
  supabase: SupabaseClient,
  userId: string,
  chave: string,
  pref: PreferenciaConversa
): Promise<boolean> {
  const { error } = await supabase
    .from('conversas_preferencias')
    .upsert({ user_id: userId, chave, ...pref, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id,chave' })
  return !error
}
