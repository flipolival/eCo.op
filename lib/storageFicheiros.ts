import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Limpeza de ficheiros no Supabase Storage.
 *
 * - removerFicheirosPorUrl: usado no browser, depois de uma foto/anexo ser
 *   substituído ou do registo que o referia ser apagado. É "best effort": nunca
 *   lança erro (o utilizador já viu a ação principal concluída) e só consegue
 *   apagar o que as políticas de storage permitem (a própria pasta, etc.).
 * - removerPasta: usado no servidor (cliente com service role), para varrer
 *   tudo o que uma conta enviou quando é eliminada.
 */

export const BUCKETS_DA_APP = ['avatares', 'publicacoes-fotos', 'forum-anexos', 'produtos-fotos'] as const
export type BucketDaApp = (typeof BUCKETS_DA_APP)[number]

const PREFIXO_PUBLICO = '/storage/v1/object/public/'

/**
 * Converte o URL público de um ficheiro do Storage da app em { bucket, caminho }.
 * Devolve null se o URL for de outro sítio ou de um bucket que não é da app.
 */
export function localizarFicheiro(url: string | null | undefined): { bucket: BucketDaApp; caminho: string } | null {
  if (!url) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  try {
    const alvo = new URL(url)
    if (alvo.host !== new URL(base).host) return null
    if (!alvo.pathname.startsWith(PREFIXO_PUBLICO)) return null
    const resto = alvo.pathname.slice(PREFIXO_PUBLICO.length)
    const barra = resto.indexOf('/')
    if (barra < 1) return null
    const bucket = resto.slice(0, barra)
    if (!(BUCKETS_DA_APP as readonly string[]).includes(bucket)) return null
    const caminho = decodeURIComponent(resto.slice(barra + 1))
    if (!caminho) return null
    return { bucket: bucket as BucketDaApp, caminho }
  } catch {
    return null
  }
}

/**
 * Apaga os ficheiros correspondentes a estes URLs públicos. Ignora URLs vazios,
 * duplicados e de fora do Storage da app. `manter` são URLs que NÃO se apagam
 * (por exemplo, o novo, caso coincida com um antigo). Nunca lança.
 */
export async function removerFicheirosPorUrl(
  supabase: Pick<SupabaseClient, 'storage'>,
  urls: Array<string | null | undefined>,
  manter: Array<string | null | undefined> = []
): Promise<void> {
  try {
    const aManter = new Set(manter.filter((u): u is string => !!u))
    const porBucket = new Map<BucketDaApp, Set<string>>()
    for (const url of urls) {
      if (!url || aManter.has(url)) continue
      const ficheiro = localizarFicheiro(url)
      if (!ficheiro) continue
      if (!porBucket.has(ficheiro.bucket)) porBucket.set(ficheiro.bucket, new Set())
      porBucket.get(ficheiro.bucket)!.add(ficheiro.caminho)
    }
    for (const [bucket, caminhos] of porBucket) {
      const { error } = await supabase.storage.from(bucket).remove([...caminhos])
      if (error) console.warn('[storage] não foi possível apagar ficheiros de', bucket, error.message)
    }
  } catch (erro) {
    console.warn('[storage] limpeza de ficheiros falhou', erro)
  }
}

/**
 * Lê os URLs de fotos que uma linha tem guardados (em colunas texto ou texto[]),
 * para se poderem apagar do storage depois de a linha mudar ou ser eliminada.
 */
export async function lerUrlsDeFotos(
  supabase: Pick<SupabaseClient, 'from'>,
  tabela: string,
  id: string,
  colunas: string[]
): Promise<string[]> {
  try {
    const { data } = await supabase.from(tabela).select(colunas.join(',')).eq('id', id).maybeSingle()
    const linha = data as unknown as Record<string, unknown> | null
    if (!linha) return []
    const urls: string[] = []
    for (const coluna of colunas) {
      const valor = linha[coluna]
      if (typeof valor === 'string') urls.push(valor)
      else if (Array.isArray(valor)) for (const v of valor) if (typeof v === 'string') urls.push(v)
    }
    return urls
  } catch {
    return []
  }
}

/**
 * Apaga todos os ficheiros diretamente dentro de `pasta` (sem subpastas) num
 * bucket. Lança se não conseguir (para o chamador poder parar). Devolve quantos
 * ficheiros apagou. Pensado para o cliente com service role.
 */
export async function removerPasta(
  supabase: Pick<SupabaseClient, 'storage'>,
  bucket: string,
  pasta: string
): Promise<number> {
  const TAMANHO_PAGINA = 1000
  let removidos = 0
  for (;;) {
    const { data, error } = await supabase.storage.from(bucket).list(pasta, { limit: TAMANHO_PAGINA })
    if (error) throw new Error(`Não foi possível listar ${bucket}/${pasta}: ${error.message}`)
    // Entradas sem id são "subpastas" virtuais; não há ficheiros nelas que nos interessem.
    const ficheiros = (data ?? []).filter((f) => f.id)
    if (ficheiros.length === 0) break

    const { data: apagados, error: erroRemover } = await supabase.storage
      .from(bucket)
      .remove(ficheiros.map((f) => `${pasta}/${f.name}`))
    if (erroRemover) throw new Error(`Não foi possível apagar em ${bucket}/${pasta}: ${erroRemover.message}`)
    // Se nada foi apagado, parar em vez de ficar em ciclo.
    if (!apagados || apagados.length === 0) throw new Error(`Nenhum ficheiro apagado em ${bucket}/${pasta}.`)

    removidos += apagados.length
    if ((data ?? []).length < TAMANHO_PAGINA) break
  }
  return removidos
}

/**
 * Apaga tudo o que uma conta enviou para o Storage. Chamar ANTES de apagar o
 * utilizador (depois, a linha de "produtores" já não existe e perde-se a pasta
 * das fotos de produtos). Lança se alguma pasta não puder ser limpa.
 *
 * Fica de fora o que pertence a uma cooperativa ou comunidade (logos em
 * "cooperativas/<id>/" e "comunidades/<id>/"): é da entidade, não da pessoa.
 */
export async function removerFicheirosDaConta(
  admin: SupabaseClient,
  userId: string
): Promise<number> {
  const { data: produtores, error } = await admin.from('produtores').select('id').eq('user_id', userId)
  if (error) throw new Error(`Não foi possível ler os produtores: ${error.message}`)

  const pastas: Array<[string, string]> = [
    ['avatares', userId],
    ['avatares', `cooperativas/registos/${userId}`],
    ['publicacoes-fotos', userId],
    ['forum-anexos', userId],
    ...((produtores ?? []) as Array<{ id: string }>).map((p): [string, string] => ['produtos-fotos', p.id]),
  ]

  let total = 0
  for (const [bucket, pasta] of pastas) total += await removerPasta(admin, bucket, pasta)
  return total
}
