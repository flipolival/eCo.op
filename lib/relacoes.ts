import type { Produto } from '@/lib/supabase'

/** Achata a relação produto_categorias -> categorias para facilitar o uso na UI. */
export function achatarCategorias(relacoes: Produto['produto_categorias']): NonNullable<Produto['categorias']> {
  return (relacoes ?? [])
    .map((r) => r.categorias)
    .filter((c): c is NonNullable<typeof c> => c != null)
}

/** Indexa linhas que têm `user_id` (por exemplo, perfis) por esse identificador. */
export function indexarPorUserId<T extends { user_id: string }>(linhas: T[] | null | undefined): Map<string, T> {
  return new Map((linhas ?? []).map((l) => [l.user_id, l] as const))
}
