import { NextRequest, NextResponse } from 'next/server'
import { lookup as dnsLookup } from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import zlib from 'node:zlib'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'
import { ipPrivado } from '@/lib/ipPrivado'
import { removerFicheirosPorUrl } from '@/lib/storageFicheiros'

export const maxDuration = 60

// Pára de começar cooperativas novas um pouco antes do maxDuration (mesma margem do cron
// verificar-desvalorizacao-boletos). O que ficar por tratar não se perde: a resposta traz
// "parcial" e "proximo" e o cliente continua daí (ver recolherLogos em app/cooperativas/page.tsx).
const ORCAMENTO_MS = (maxDuration - 10) * 1000
// Teto por cooperativa: um site lento (vários timeouts de 8 s em páginas, redirecionamentos e
// candidatos) não pode gastar o orçamento todo, e garante que cada pedido avança pelo menos uma.
const TEMPO_MAX_COOPERATIVA_MS = 20_000
const TEMPO_MAX_PEDIDO_MS = 8000

class TempoEsgotado extends Error {
  constructor() {
    super('Tempo esgotado')
  }
}

const TIPOS_IMAGEM: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
const REDES_SOCIAIS = /(^|\.)(facebook|instagram|linkedin|twitter|x)\.com$/i
const MAX_HTML = 1_000_000
const MAX_IMAGEM = 3_000_000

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
function pedir(alvo: URL, maxBytes: number, prazo: number): Promise<RespostaHttp | null> {
  return new Promise((resolver, rejeitar) => {
    const restante = prazo - Date.now()
    if (restante <= 0) return rejeitar(new TempoEsgotado())
    const modulo = alvo.protocol === 'https:' ? https : http
    const pedido = modulo.request(
      alvo,
      {
        method: 'GET',
        agent: false, // sem reutilizar ligações entre pedidos
        lookup: resolverSeguro,
        signal: AbortSignal.timeout(Math.min(TEMPO_MAX_PEDIDO_MS, restante)),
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
async function obter(urlInicial: string, maxBytes: number, prazo: number): Promise<{ url: string; tipo: string; corpo: Buffer } | null> {
  let url = urlInicial
  for (let salto = 0; salto < 4; salto++) {
    const alvo = new URL(url)
    if (alvo.protocol !== 'http:' && alvo.protocol !== 'https:') return null
    // IP escrito no endereço (o Node não passa pelo DNS nesse caso). O URL já
    // normaliza grafias como http://2130706433/ ou http://0x7f.1/ para 127.0.0.1.
    const anfitriao = alvo.hostname.replace(/^\[|\]$/g, '')
    if (net.isIP(anfitriao) && ipPrivado(anfitriao)) return null

    const resposta = await pedir(alvo, maxBytes, prazo)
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
  const inicio = Date.now()
  const prazoGlobal = inicio + ORCAMENTO_MS
  const corpo = await request.json().catch(() => ({}))
  const substituir = corpo?.substituir === true
  const apartirDe = Number.isInteger(corpo?.apartirDe) && corpo.apartirDe > 0 ? (corpo.apartirDe as number) : 0

  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data: cooperativas, error } = await supabase.from('cooperativas').select('id, nome, site, foto_url').order('nome').order('id')
  if (error) return erroServidor('admin/recolher-logos', error, 'Não foi possível carregar as cooperativas.', 500)

  /**
   * Trata uma cooperativa. Devolve null se o orçamento global acabou a meio (fica por tratar e
   * o cliente repete a partir dela); se foi só o teto desta cooperativa, devolve estado 'erro'.
   */
  async function tratar(c: { id: string; nome: string; site: string | null; foto_url: string | null }): Promise<Resultado | null> {
    const base = { id: c.id, nome: c.nome }
    if (c.foto_url && !substituir) return { ...base, estado: 'ja_tem' }
    if (!c.site) return { ...base, estado: 'sem_site' }

    const prazo = Math.min(prazoGlobal, Date.now() + TEMPO_MAX_COOPERATIVA_MS)
    try {
      const urlSite = new URL(/^https?:\/\//i.test(c.site) ? c.site : `https://${c.site}`)
      if (REDES_SOCIAIS.test(urlSite.hostname)) return { ...base, estado: 'rede_social' }

      const pagina = await obter(urlSite.toString(), MAX_HTML, prazo)
      if (!pagina) return { ...base, estado: 'sem_logo' }

      for (const candidato of candidatosLogo(pagina.corpo.toString('utf8'), pagina.url)) {
        if (Date.now() >= prazo) throw new TempoEsgotado()
        let imagem
        try {
          imagem = await obter(candidato, MAX_IMAGEM, prazo)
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
          // A imagem nova ficou sem uso: não deixar ficheiros órfãos no bucket.
          await removerFicheirosPorUrl(supabase, [publica.publicUrl])
          return { ...base, estado: 'erro', fonte: 'Falha ao atualizar a cooperativa.' }
        }
        // Só depois de a cooperativa apontar para o logo novo se apaga o antigo.
        await removerFicheirosPorUrl(supabase, [c.foto_url], [publica.publicUrl])
        return { ...base, estado: 'atualizada', fonte: candidato }
      }
      return { ...base, estado: 'sem_logo' }
    } catch (e) {
      if (e instanceof TempoEsgotado || Date.now() >= prazo) {
        // Orçamento global esgotado: fica por tratar. Só o teto desta cooperativa: segue-se.
        if (Date.now() >= prazoGlobal) return null
        return { ...base, estado: 'erro', fonte: 'O site demorou demasiado a responder.' }
      }
      console.error('[admin/recolher-logos]', c.id, e)
      return { ...base, estado: 'erro', fonte: 'Erro ao obter o logo.' }
    }
  }

  // Poucas de cada vez, para não sobrecarregar os sites nem estourar o tempo. Não se
  // começa um lote novo depois do orçamento; o que fica por tratar vai em "proximo".
  const resultados: Resultado[] = []
  const lista = cooperativas || []
  let proximo = Math.min(apartirDe, lista.length)
  let parcial = false
  while (proximo < lista.length) {
    if (Date.now() >= prazoGlobal) {
      parcial = true
      break
    }
    const lote = lista.slice(proximo, proximo + 4)
    const feitos = await Promise.all(lote.map(tratar))
    // Só conta o prefixo contínuo de tratadas: se uma ficou a meio, repete-se a partir dela.
    const primeiraPendente = feitos.findIndex((r) => r === null)
    const concluidos = primeiraPendente === -1 ? feitos : feitos.slice(0, primeiraPendente)
    resultados.push(...(concluidos as Resultado[]))
    proximo += concluidos.length
    if (primeiraPendente !== -1) {
      parcial = true
      break
    }
  }

  return NextResponse.json({ resultados, parcial, proximo, total: lista.length })
}
