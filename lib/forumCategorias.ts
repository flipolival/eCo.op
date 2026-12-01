import type { ForumCategoria } from '@/lib/supabase'

/** Categorias retiradas do fórum. Mesmo que ainda existam na base de dados, deixam de ser mostradas. */
const SLUGS_RETIRADOS = new Set(['feedback-ecoop'])
const NOMES_RETIRADOS = new Set(['feedback sobre a eco.op'])

export function categoriaForumVisivel(c: Pick<ForumCategoria, 'nome' | 'slug'>): boolean {
  return !SLUGS_RETIRADOS.has((c.slug || '').toLowerCase()) && !NOMES_RETIRADOS.has((c.nome || '').trim().toLowerCase())
}
