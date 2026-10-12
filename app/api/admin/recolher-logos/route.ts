import { NextRequest, NextResponse } from 'next/server'
import { lookup } from 'node:dns/promises'
import net from 'node:net'
import { exigirAdmin } from '@/lib/adminSessao'

export const maxDuration = 60

// Chave da API de pesquisa de imagens da Brave (https://api.search.brave.com). Sem ela, só se procura no site da cooperativa.
const CHAVE_PESQUISA = process.env.BRAVE_SEARCH_API_KEY
// Deixa margem antes do limite de tempo da função; o que ficar por tratar fica como "pendente".
const MARGEM_MS = 50_000

const TIPOS_IMAGEM: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
const REDES_SOCIAIS = /(^|\.)(facebook|instagram|linkedin|twitter|x)\.com$/i
const MAX_HTML = 1_000_000
const MAX_IMAGEM = 3_000_000

function ipPrivado(ip: string): boolean {
  if (ip.startsWith('::ffff:')) return ipPrivado(ip.slice(7))
  if (net.isIPv6(ip)) {
    const baixo = ip.toLowerCase()
    return baixo === '::1' || baixo === '::' || baixo.startsWith('fc') || baixo.startsWith('fd') || baixo.startsWith('fe8') || baixo.startsWith('fe9') || baixo.startsWith('fea') || baixo.startsWith('feb')
  }
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
}

/**
 * GET com proteção contra pedidos a endereços internos (os sites das
 * cooperativas são escritos por membros): só http/https, recusa IPs privados
 * (também depois de redirecionamentos), com limite de tempo e de tamanho.
 */
async function obter(urlInicial: string, maxBytes: number): Promise<{ url: string; tipo: string; corpo: Buffer } | null> {
  let url = urlInicial
  for (let salto = 0; salto < 4; salto++) {
    const alvo = new URL(url)
    if (alvo.protocol !== 'http:' && alvo.protocol !== 'https:') return null
    const enderecos = net.isIP(alvo.hostname) ? [{ address: alvo.hostname }] : await lookup(alvo.hostname, { all: true })
    if (enderecos.length === 0 || enderecos.some((e) => ipPrivado(e.address))) return null

    const resposta = await fetch(alvo, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; eCo.op logo-bot)', Accept: 'text/html,image/*;q=0.8,*/*;q=0.5' },
    })
    if (resposta.status >= 300 && resposta.status < 400 && resposta.headers.get('location')) {
      url = new URL(resposta.headers.get('location')!, alvo).toString()
      continue
    }
    if (!resposta.ok || !resposta.body) return null

    const pedacos: Uint8Array[] = []
    let total = 0
    for await (const pedaco of resposta.body as unknown as AsyncIterable<Uint8Array>) {
      total += pedaco.length
      if (total > maxBytes) return null
      pedacos.push(pedaco)
    }
    return { url, tipo: (resposta.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), corpo: Buffer.concat(pedacos) }
  }
  return null
}

function atributos(tag: string): Record<string, string> {
  const resultado: Record<string, string> = {}
  for (const m of tag.matchAll(/([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) resultado[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim()
  return resultado
}

/** URLs de imagens candidatas a logo, da mais para a menos provável. */
function candidatosLogo(html: string, base: string): string[] {
  const jsonld: string[] = []
  const icones: { href: string; tamanho: number }[] = []
  const apple: string[] = []
  const og: string[] = []

  for (const m of html.matchAll(/"logo"\s*:\s*(?:"([^"]+)"|\{[^}]*?"(?:url|contentUrl)"\s*:\s*"([^"]+)")/g)) jsonld.push(m[1] || m[2])

  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = atributos(m[0])
    const rel = (a.rel || '').toLowerCase()
    if (!a.href) continue
    if (rel.includes('apple-touch-icon')) apple.push(a.href)
    else if (rel.split(/\s+/).includes('icon') || rel === 'shortcut icon') {
      icones.push({ href: a.href, tamanho: parseInt((a.sizes || '').split('x')[0], 10) || 0 })
    }
  }
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = atributos(m[0])
    if ((a.property === 'og:image' || a.name === 'twitter:image') && a.content) og.push(a.content)
  }

  icones.sort((x, y) => y.tamanho - x.tamanho)
  const todos = [...jsonld, ...apple, ...icones.map((i) => i.href), ...og]
  const unicos = new Set<string>()
  for (const t of todos) {
    try {
      unicos.add(new URL(t.replace(/&amp;/g, '&'), base).toString())
    } catch {
      // URL inválido: ignora.
    }
  }
  return [...unicos]
}

function tipoPelosBytes(b: Buffer): string | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  if (b.length > 6 && b.toString('ascii', 0, 3) === 'GIF') return 'image/gif'
  return null
}

type Resultado = {
  id: string
  nome: string
  estado: 'atualizada' | 'ja_tem' | 'sem_site' | 'rede_social' | 'sem_logo' | 'pendente' | 'erro'
  fonte?: string
}

const semAcentos = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const PALAVRAS_GENERICAS = new Set(['cooperativa', 'cooperativas', 'coop', 'crl', 'cipsrl', 'csc', 'de', 'da', 'do', 'das', 'dos', 'del', 'la', 'el', 'the', 'and'])

/** Palavras do nome que distinguem a cooperativa (sem "Cooperativa", artigos, etc.). */
function palavrasDoNome(nome: string): string[] {
  return semAcentos(nome)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 2 && !PALAVRAS_GENERICAS.has(p))
}

const dormir = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// A API gratuita da Brave aceita cerca de 1 pedido por segundo: as pesquisas esperam a sua vez.
let proximaPesquisa = 0
async function esperarVez() {
  const agora = Date.now()
  const quando = Math.max(agora, proximaPesquisa)
  proximaPesquisa = quando + 1100
  if (quando > agora) await dormir(quando - agora)
}

/**
 * Procura imagens de logo pela internet (pesquisa de imagens da Brave). Só
 * devolve resultados cujo título ou página mencionam o nome da cooperativa,
 * para não trazer logos de outras entidades; os que dizem "logo" vêm primeiro.
 */
async function pesquisarLogosNaInternet(nome: string, chave: string): Promise<string[]> {
  const palavras = palavrasDoNome(nome)
  const endereco = new URL('https://api.search.brave.com/res/v1/images/search')
  endereco.searchParams.set('q', `${nome} logo`)
  endereco.searchParams.set('count', '20')
  endereco.searchParams.set('safesearch', 'strict')

  let dados: any = null
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    await esperarVez()
    const resposta = await fetch(endereco, {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json', 'X-Subscription-Token': chave },
    })
    if (resposta.status === 429) continue
    if (!resposta.ok) throw new Error(`Pesquisa de imagens: erro ${resposta.status}`)
    dados = await resposta.json()
    break
  }
  if (!dados) throw new Error('Pesquisa de imagens: limite de pedidos atingido.')

  const minimo = Math.max(1, Math.ceil(palavras.length / 2))
  const pontuados: { url: string; pontos: number }[] = []
  for (const r of (dados.results as any[]) || []) {
    const url: unknown = r?.properties?.url
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) continue
    const texto = semAcentos(`${r.title || ''} ${r.url || ''} ${url}`)
    const acertos = palavras.filter((p) => texto.includes(p)).length
    if (palavras.length > 0 && acertos < minimo) continue

    const largura = Number(r?.properties?.width) || 0
    const altura = Number(r?.properties?.height) || 0
    let pontos = acertos * 10
    if (texto.includes('logo')) pontos += 5
    if (/\.png(\?|$)/i.test(url)) pontos += 2
    if (largura && altura && largura / altura >= 0.6 && largura / altura <= 1.8) pontos += 3
    pontuados.push({ url, pontos })
  }
  pontuados.sort((a, b) => b.pontos - a.pontos)
  return [...new Set(pontuados.map((p) => p.url))].slice(0, 6)
}

/**
 * Procura o logo de cada cooperativa: primeiro no seu site (JSON-LD "logo",
 * ícone da página, imagem de partilha) e, se não encontrar, pela internet
 * (pesquisa de imagens, precisa de BRAVE_SEARCH_API_KEY). Guarda-o no bucket
 * "avatares" e atualiza cooperativas.foto_url. Por omissão só preenche as que
 * não têm logo; com { substituir: true } troca também os já definidos. Se o
 * tempo acabar, as que faltam ficam "pendentes": basta voltar a executar.
 */
export async function POST(request: NextRequest) {
  const corpo = await request.json().catch(() => ({}))
  const substituir = corpo?.substituir === true
  const limite = Date.now() + MARGEM_MS

  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data: cooperativas, error } = await supabase.from('cooperativas').select('id, nome, site, foto_url').order('nome')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Descarrega as imagens candidatas por ordem e guarda a primeira válida como logo.
  async function guardarPrimeiraValida(
    c: { id: string },
    candidatos: string[],
    base: { id: string; nome: string }
  ): Promise<Resultado | null> {
    for (const candidato of candidatos) {
      let imagem
      try {
        imagem = await obter(candidato, MAX_IMAGEM)
      } catch {
        continue
      }
      if (!imagem || imagem.corpo.length < 500) continue
      const tipo = tipoPelosBytes(imagem.corpo)
      if (!tipo || !TIPOS_IMAGEM[tipo]) continue

      const caminho = `cooperativas/${c.id}/logo-${Date.now()}.${TIPOS_IMAGEM[tipo]}`
      const { error: erroUpload } = await supabase.storage.from('avatares').upload(caminho, imagem.corpo, { contentType: tipo })
      if (erroUpload) return { ...base, estado: 'erro', fonte: erroUpload.message }

      const { data: publica } = supabase.storage.from('avatares').getPublicUrl(caminho)
      const { error: erroUpdate } = await supabase.from('cooperativas').update({ foto_url: publica.publicUrl }).eq('id', c.id)
      if (erroUpdate) return { ...base, estado: 'erro', fonte: erroUpdate.message }
      return { ...base, estado: 'atualizada', fonte: candidato }
    }
    return null
  }

  async function tratar(c: { id: string; nome: string; site: string | null; foto_url: string | null }): Promise<Resultado> {
    const base = { id: c.id, nome: c.nome }
    if (c.foto_url && !substituir) return { ...base, estado: 'ja_tem' }
    if (Date.now() > limite) return { ...base, estado: 'pendente' }

    // 1) No site da cooperativa.
    let estadoSite: Resultado['estado'] = 'sem_logo'
    let erroSite = ''
    if (!c.site) {
      estadoSite = 'sem_site'
    } else {
      try {
        const urlSite = new URL(/^https?:\/\//i.test(c.site) ? c.site : `https://${c.site}`)
        if (REDES_SOCIAIS.test(urlSite.hostname)) {
          estadoSite = 'rede_social'
        } else {
          const pagina = await obter(urlSite.toString(), MAX_HTML)
          if (pagina) {
            const resultado = await guardarPrimeiraValida(c, candidatosLogo(pagina.corpo.toString('utf8'), pagina.url), base)
            if (resultado) return resultado
          }
        }
      } catch (e: any) {
        erroSite = e?.message || 'Erro.'
      }
    }

    // 2) Se o site não deu logo (ou não há site, ou é uma rede social): pesquisa na internet.
    if (!CHAVE_PESQUISA) return erroSite ? { ...base, estado: 'erro', fonte: erroSite } : { ...base, estado: estadoSite }
    try {
      const candidatos = await pesquisarLogosNaInternet(c.nome, CHAVE_PESQUISA)
      const resultado = await guardarPrimeiraValida(c, candidatos, base)
      return resultado || { ...base, estado: 'sem_logo' }
    } catch (e: any) {
      return { ...base, estado: 'erro', fonte: e?.message || 'Erro.' }
    }
  }

  // Poucas de cada vez, para não sobrecarregar os sites nem estourar o tempo.
  const resultados: Resultado[] = []
  const lista = cooperativas || []
  for (let i = 0; i < lista.length; i += 4) {
    resultados.push(...(await Promise.all(lista.slice(i, i + 4).map(tratar))))
  }

  return NextResponse.json({ resultados, pesquisaInternet: !!CHAVE_PESQUISA })
}
