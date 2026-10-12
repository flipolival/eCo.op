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

// Palavras que não distinguem uma cooperativa de outra ("Rizoma" e
// "Rizoma Cooperativa Integral" são a mesma).
const PALAVRAS_VAZIAS = new Set(['cooperativa', 'integral', 'de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em'])

/**
 * Chave de "semelhança": nome normalizado, sem pontuação, sem espaços e sem
 * as palavras vazias. "Coop 99" e "Coop99" dão a mesma chave, tal como
 * "Rizoma" e "Rizoma Cooperativa Integral".
 */
export function chaveSemelhanca(nome: string): string {
  const base = normalizarNomeCooperativa(nome)
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  const chave = base
    .split(' ')
    .filter((p) => p && !PALAVRAS_VAZIAS.has(p))
    .join('')
  return chave || base.replace(/ /g, '')
}

function parecidas(a: string, b: string): boolean {
  if (a === b) return true
  const [curta, longa] = a.length <= b.length ? [a, b] : [b, a]
  // "CoopAMO" parece-se com "CoopAMO - Cooperativa Agricultura e Mar do Oeste".
  return curta.length >= 5 && longa.startsWith(curta)
}

export type GrupoDuplicadas<T> = { cooperativas: T[]; exato: boolean }

/**
 * Junta as cooperativas com nomes iguais (exato) ou muito parecidos. Quem
 * decide se são mesmo a mesma é o administrador, ao escolher qual manter.
 */
export function agruparPossiveisDuplicadas<T extends { nome: string }>(lista: T[]): GrupoDuplicadas<T>[] {
  const chaves = lista.map((c) => chaveSemelhanca(c.nome))
  const pai = lista.map((_, i) => i)
  const raiz = (i: number): number => (pai[i] === i ? i : (pai[i] = raiz(pai[i])))

  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      if (parecidas(chaves[i], chaves[j])) pai[raiz(j)] = raiz(i)
    }
  }

  const grupos = new Map<number, T[]>()
  lista.forEach((c, i) => grupos.set(raiz(i), [...(grupos.get(raiz(i)) || []), c]))

  return [...grupos.values()]
    .filter((g) => g.length > 1)
    .map((g) => ({
      cooperativas: g,
      exato: new Set(g.map((c) => normalizarNomeCooperativa(c.nome))).size === 1,
    }))
}
