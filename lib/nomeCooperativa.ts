import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Nome "comparável" de uma cooperativa: ignora maiúsculas/minúsculas,
 * acentos, espaços a mais e o tipo de apóstrofo (T'inspirar, T’inspirar,
 * T´Inspirar ...). Duas cooperativas com o mesmo nome normalizado são a
 * mesma cooperativa. (A função SQL normalizar_nome_cooperativa faz o mesmo,
 * exceto os acentos, por isso a verificação aqui é a mais apertada.)
 */
export function normalizarNomeCooperativa(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2019\u2018\u00b4\u0060\u2032]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Procura, entre as cooperativas existentes, uma com este nome (normalizado). */
export async function encontrarCooperativaPorNome(
  supabase: SupabaseClient,
  nome: string
): Promise<{ id: string; nome: string } | null> {
  const alvo = normalizarNomeCooperativa(nome)
  if (!alvo) return null
  const { data } = await supabase.from('cooperativas').select('id, nome')
  return ((data || []) as { id: string; nome: string }[]).find((c) => normalizarNomeCooperativa(c.nome) === alvo) || null
}
