import { NextRequest, NextResponse } from 'next/server'
import { lookup } from 'node:dns/promises'
import net from 'node:net'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'

export const maxDuration = 60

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

type Resultado = { id: string; nome: string; estado: 'atualizada' | 'ja_tem' | 'sem_site' | 'rede_social' | 'sem_logo' | 'erro'; fonte?: string }

/**
 * Procura o logo de cada cooperativa no seu site (JSON-LD "logo", ícone da
 * página, imagem de partilha), guarda-o no bucket "avatares" e atualiza
 * cooperativas.foto_url. Por omissão só preenche as que não têm logo;
 * com { substituir: true } troca também os já definidos.
 */
export async function POST(request: NextRequest) {
  const corpo = await request.json().catch(() => ({}))
  const substituir = corpo?.substituir === true

  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data: cooperativas, error } = await supabase.from('cooperativas').select('id, nome, site, foto_url').order('nome')
  if (error) return erroServidor('admin/recolher-logos', error, 'Não foi possível carregar as cooperativas.', 500)

  async function tratar(c: { id: string; nome: string; site: string | null; foto_url: string | null }): Promise<Resultado> {
    const base = { id: c.id, nome: c.nome }
    if (c.foto_url && !substituir) return { ...base, estado: 'ja_tem' }
    if (!c.site) return { ...base, estado: 'sem_site' }

    try {
      const urlSite = new URL(/^https?:\/\//i.test(c.site) ? c.site : `https://${c.site}`)
      if (REDES_SOCIAIS.test(urlSite.hostname)) return { ...base, estado: 'rede_social' }

      const pagina = await obter(urlSite.toString(), MAX_HTML)
      if (!pagina) return { ...base, estado: 'sem_logo' }

      for (const candidato of candidatosLogo(pagina.corpo.toString('utf8'), pagina.url)) {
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
        if (erroUpload) {
          console.error('[admin/recolher-logos] upload', c.id, erroUpload)
          return { ...base, estado: 'erro', fonte: 'Falha ao guardar a imagem.' }
        }

        const { data: publica } = supabase.storage.from('avatares').getPublicUrl(caminho)
        const { error: erroUpdate } = await supabase.from('cooperativas').update({ foto_url: publica.publicUrl }).eq('id', c.id)
        if (erroUpdate) {
          console.error('[admin/recolher-logos] update', c.id, erroUpdate)
          return { ...base, estado: 'erro', fonte: 'Falha ao atualizar a cooperativa.' }
        }
        return { ...base, estado: 'atualizada', fonte: candidato }
      }
      return { ...base, estado: 'sem_logo' }
    } catch (e) {
      console.error('[admin/recolher-logos]', c.id, e)
      return { ...base, estado: 'erro', fonte: 'Erro ao obter o logo.' }
    }
  }

  // Poucas de cada vez, para não sobrecarregar os sites nem estourar o tempo.
  const resultados: Resultado[] = []
  const lista = cooperativas || []
  for (let i = 0; i < lista.length; i += 4) {
    resultados.push(...(await Promise.all(lista.slice(i, i + 4).map(tratar))))
  }

  return NextResponse.json({ resultados })
}
