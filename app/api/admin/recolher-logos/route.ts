import { NextRequest, NextResponse } from 'next/server'
import { lookup as dnsLookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import zlib from 'node:zlib'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'

export const maxDuration = 60

const TIPOS_IMAGEM: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
const REDES_SOCIAIS = /(^|\.)(facebook|instagram|linkedin|twitter|x)\.com$/i
const MAX_HTML = 1_000_000
const MAX_IMAGEM = 3_000_000

/** IPv4 (a.b.c.d) que não é um endereço público normal. */
function ipv4Privado([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "esta rede"
    a === 10 ||
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local (inclui metadados cloud 169.254.169.254)
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) || // IETF
    (a === 192 && b === 0 && c === 2) || // documentação
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // testes de desempenho
    (a === 198 && b === 51 && c === 100) || // documentação
    (a === 203 && b === 0 && c === 113) || // documentação
    a >= 224 // multicast, reservado e broadcast
  )
}

/** Expande um IPv6 válido para os seus 8 grupos de 16 bits (null se não conseguir). */
function ipv6Grupos(ip: string): number[] | null {
  let texto = ip.toLowerCase().split('%')[0] // sem o identificador de zona (fe80::1%eth0)
  const comIpv4 = texto.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (comIpv4) {
    const prefixo = comIpv4[1]
    const [a, b, c, d] = comIpv4.slice(2).map(Number)
    if ([a, b, c, d].some((n) => n > 255)) return null
    texto = `${prefixo}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const partes = texto.split('::')
  if (partes.length > 2) return null
  const cabeca = partes[0] ? partes[0].split(':') : []
  const cauda = partes.length === 2 && partes[1] ? partes[1].split(':') : []
  const faltam = 8 - cabeca.length - cauda.length
  if (faltam < 0 || (partes.length === 1 && faltam !== 0)) return null
  const grupos = [...cabeca, ...Array<string>(faltam).fill('0'), ...cauda].map((g) => parseInt(g, 16))
  return grupos.length === 8 && grupos.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? grupos : null
}

/**
 * true se o endereço não for um endereço público normal. Recusa o que não
 * conseguir interpretar. Para IPv6 compara os 8 grupos numéricos, e não o
 * texto: assim apanha todas as grafias (::ffff:7f00:1, ::ffff:127.0.0.1,
 * 0:0:0:0:0:ffff:7f00:1, ...) e os IPv4 embutidos (mapeado, compatível,
 * NAT64 e 6to4).
 */
function ipPrivado(ip: string): boolean {
  if (net.isIPv4(ip)) return ipv4Privado(ip.split('.').map(Number))
  if (!net.isIPv6(ip)) return true
  const g = ipv6Grupos(ip)
  if (!g) return true
  const v4 = (alto: number, baixo: number) => [alto >> 8, alto & 255, baixo >> 8, baixo & 255]

  if (g.slice(0, 7).every((x) => x === 0) && g[7] <= 1) return true // :: e ::1
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) return ipv4Privado(v4(g[6], g[7])) // ::ffff:a.b.c.d e ::a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return ipv4Privado(v4(g[6], g[7])) // NAT64
  if (g[0] === 0x2002) return ipv4Privado(v4(g[1], g[2])) // 6to4
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8)) return true // Teredo e documentação
  if ((g[0] & 0xfe00) === 0xfc00) return true // fc00::/7 (endereços locais únicos)
  if ((g[0] & 0xffc0) === 0xfe80) return true // fe80::/10 (link-local)
  if ((g[0] & 0xffc0) === 0xfec0) return true // fec0::/10 (site-local, obsoleto)
  if ((g[0] & 0xff00) === 0xff00) return true // multicast
  return false
}

/**
 * Resolução de nomes usada na LIGAÇÃO: valida os endereços e é a própria
 * ligação que usa o endereço validado. Antes, validava-se com um lookup e o
 * fetch voltava a resolver o nome (DNS rebinding: um servidor DNS malicioso
 * podia responder com um IP público ao primeiro e 127.0.0.1 ao segundo). Aqui
 * só há uma resolução.
 */
const resolverSeguro: net.LookupFunction = (hostname, opcoes, callback) => {
  dnsLookup(hostname, { ...opcoes, all: true }, (erro, enderecos) => {
    if (erro) return callback(erro, '', 0)
    if (enderecos.length === 0 || enderecos.some((e) => ipPrivado(e.address))) {
      return callback(Object.assign(new Error('Endereço não permitido'), { code: 'ENDERECO_BLOQUEADO' }), '', 0)
    }
    if (opcoes.all) return callback(null, enderecos)
    callback(null, enderecos[0].address, enderecos[0].family)
  })
}

type RespostaHttp = { redirecionarPara: string } | { tipo: string; corpo: Buffer }

/** Um único GET (sem seguir redirecionamentos). null = recusado ou grande demais. */
function pedir(alvo: URL, maxBytes: number): Promise<RespostaHttp | null> {
  return new Promise((resolver, rejeitar) => {
    const modulo = alvo.protocol === 'https:' ? https : http
    const pedido = modulo.request(
      alvo,
      {
        method: 'GET',
        agent: false, // sem reutilizar ligações entre pedidos
        lookup: resolverSeguro,
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; eCo.op logo-bot)',
          Accept: 'text/html,image/*;q=0.8,*/*;q=0.5',
          'Accept-Encoding': 'gzip, deflate',
        },
      },
      (resposta) => {
        const estado = resposta.statusCode ?? 0
        const localizacao = resposta.headers.location
        if (estado >= 300 && estado < 400 && localizacao) {
          resposta.resume()
          return resolver({ redirecionarPara: localizacao })
        }
        if (estado < 200 || estado >= 300) {
          resposta.resume()
          return resolver(null)
        }

        const codificacao = String(resposta.headers['content-encoding'] || 'identity').toLowerCase()
        let fluxo: NodeJS.ReadableStream = resposta
        if (codificacao === 'gzip') fluxo = resposta.pipe(zlib.createGunzip())
        else if (codificacao === 'deflate') fluxo = resposta.pipe(zlib.createInflate())
        else if (codificacao !== 'identity') {
          resposta.resume()
          return resolver(null)
        }

        const pedacos: Buffer[] = []
        let total = 0
        fluxo.on('data', (pedaco: Buffer) => {
          total += pedaco.length // já descomprimido: também protege de "bombas" de compressão
          if (total > maxBytes) {
            pedido.destroy()
            return resolver(null)
          }
          pedacos.push(pedaco)
        })
        fluxo.on('end', () =>
          resolver({ tipo: String(resposta.headers['content-type'] || '').split(';')[0].trim().toLowerCase(), corpo: Buffer.concat(pedacos) })
        )
        fluxo.on('error', rejeitar)
      }
    )
    pedido.on('error', (erro: NodeJS.ErrnoException) => {
      // Nome que resolve para um endereço interno: tratado como "não há logo".
      if (erro.code === 'ENDERECO_BLOQUEADO') return resolver(null)
      rejeitar(erro)
    })
    pedido.end()
  })
}

/**
 * GET com proteção contra pedidos a endereços internos (os sites das
 * cooperativas são escritos por membros): só http/https, recusa IPs privados
 * (também em cada redirecionamento e na própria ligação, ver resolverSeguro),
 * com limite de tempo e de tamanho.
 */
async function obter(urlInicial: string, maxBytes: number): Promise<{ url: string; tipo: string; corpo: Buffer } | null> {
  let url = urlInicial
  for (let salto = 0; salto < 4; salto++) {
    const alvo = new URL(url)
    if (alvo.protocol !== 'http:' && alvo.protocol !== 'https:') return null
    // IP escrito no endereço (o Node não passa pelo DNS nesse caso). O URL já
    // normaliza grafias como http://2130706433/ ou http://0x7f.1/ para 127.0.0.1.
    const anfitriao = alvo.hostname.replace(/^\[|\]$/g, '')
    if (net.isIP(anfitriao) && ipPrivado(anfitriao)) return null

    const resposta = await pedir(alvo, maxBytes)
    if (!resposta) return null
    if ('redirecionarPara' in resposta) {
      url = new URL(resposta.redirecionarPara, alvo).toString()
      continue
    }
    return { url, tipo: resposta.tipo, corpo: resposta.corpo }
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
