'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale } from '@/lib/i18n'

export type CooperativaMapa = {
  id: string
  nome: string
  descricao: string | null
  localidade: string | null
  ramos: string[] | null
  email_publico: string | null
  site: string | null
  telefone: string | null
  ponto: { lat: number; lng: number } | null
}

type Par = [number, number]

// Carrega o Leaflet (mapa) via CDN, só no browser — o mesmo método do mapa de produtores.
function carregarLeaflet(): Promise<any> {
  return new Promise((resolve, reject) => {
    const janela = window as any
    if (janela.L) {
      resolve(janela.L)
      return
    }
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
    document.head.appendChild(css)

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.onload = () => resolve(janela.L)
    script.onerror = () => reject(new Error('Não foi possível carregar o mapa.'))
    document.head.appendChild(script)
  })
}

const CHAVE_CACHE = 'coop-geocodificacao-v1'

function lerCache(): Record<string, Par | null> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_CACHE) || '{}')
  } catch {
    return {}
  }
}

function guardarCache(cache: Record<string, Par | null>) {
  try {
    localStorage.setItem(CHAVE_CACHE, JSON.stringify(cache))
  } catch {
    // Sem armazenamento disponível — só perde a cache.
  }
}

// Termos a tentar para uma localidade: o texto completo e, se falhar
// (por exemplo por ter nº de loja ou nome de espaço), versões mais curtas.
function variantes(localidade: string): string[] {
  const semParenteses = localidade.replace(/\(([^)]*)\)/g, ', $1').replace(/\s+,/g, ',').replace(/,\s*,/g, ',')
  const partes = semParenteses.split(',').map((p) => p.trim()).filter(Boolean)
  const lista = [localidade, partes.join(', ')]
  for (let i = 1; i < partes.length; i++) lista.push(partes.slice(i).join(', '))
  const unicas = Array.from(new Set(lista.filter(Boolean)))
  return unicas.slice(0, 4).map((v) => (/espanha|spain|españa/i.test(v) ? v : `${v}, Portugal`))
}

// Procura coordenadas através do serviço gratuito do OpenStreetMap (Nominatim).
// Devolve undefined em caso de erro de rede (para voltar a tentar mais tarde)
// e null quando o sítio realmente não foi encontrado.
async function geocodificar(termo: string): Promise<Par | null | undefined> {
  try {
    const resposta = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(termo)}`)
    if (!resposta.ok) return undefined
    const dados = await resposta.json()
    if (dados && dados[0]) return [parseFloat(dados[0].lat), parseFloat(dados[0].lon)]
    return null
  } catch {
    return undefined
  }
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

function esc(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}

function urlSegura(url: string): string | null {
  const limpo = url.trim()
  if (!limpo) return null
  if (/^https?:\/\//i.test(limpo)) return limpo
  if (/^[a-z][a-z0-9+.-]*:/i.test(limpo)) return null // outros esquemas (javascript:, etc.)
  return `https://${limpo}`
}

function pontoValido(p: CooperativaMapa['ponto']): p is { lat: number; lng: number } {
  return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
}

// Mapa com as cooperativas; ao carregar num marcador abre a informação da cooperativa.
// Usa as coordenadas guardadas (ponto) e, quando faltam, localiza pela localidade.
export default function MapaCooperativas({ cooperativas }: { cooperativas: CooperativaMapa[] }) {
  const { t } = useLocale()
  const divRef = useRef<HTMLDivElement>(null)
  const mapaRef = useRef<any>(null)
  const camadaRef = useRef<any>(null)
  const [aLocalizar, setALocalizar] = useState(false)
  const [naoLocalizadas, setNaoLocalizadas] = useState<string[]>([])
  const [erroMapa, setErroMapa] = useState(false)

  useEffect(() => {
    return () => {
      if (mapaRef.current) {
        mapaRef.current.remove()
        mapaRef.current = null
        camadaRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    let cancelado = false

    function conteudoPopup(c: CooperativaMapa): string {
      const linhas: string[] = []
      linhas.push(`<strong><a href="/cooperativas/${encodeURIComponent(c.id)}">${esc(c.nome)}</a></strong>`)
      if (c.localidade) linhas.push(`📍 ${esc(c.localidade)}`)
      if (c.ramos && c.ramos.length > 0) linhas.push(esc(c.ramos.map((r) => t(`ramo.${r}`)).join(' · ')))
      if (c.descricao) linhas.push(esc(c.descricao.length > 160 ? `${c.descricao.slice(0, 157)}…` : c.descricao))
      if (c.email_publico) linhas.push(`✉️ <a href="mailto:${esc(c.email_publico)}">${esc(c.email_publico)}</a>`)
      if (c.telefone) linhas.push(`📞 <a href="tel:${esc(c.telefone)}">${esc(c.telefone)}</a>`)
      const site = c.site ? urlSegura(c.site) : null
      if (site) linhas.push(`🔗 <a href="${esc(site)}" target="_blank" rel="noopener noreferrer">${esc(c.site as string)}</a>`)
      linhas.push(`<a href="/cooperativas/${encodeURIComponent(c.id)}">${esc(t('mapa.verPerfil'))}</a>`)
      return `<div style="min-width:190px;max-width:260px">${linhas.map((l) => `<div style="margin:0.25rem 0">${l}</div>`).join('')}</div>`
    }

    async function atualizar() {
      let L: any
      try {
        L = await carregarLeaflet()
      } catch {
        setErroMapa(true)
        return
      }
      if (cancelado || !divRef.current) return

      if (!mapaRef.current) {
        mapaRef.current = L.map(divRef.current).setView([39.6, -8.0], 6)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; colaboradores do OpenStreetMap',
          maxZoom: 18,
        }).addTo(mapaRef.current)
        camadaRef.current = L.featureGroup().addTo(mapaRef.current)
      }

      const mapa = mapaRef.current
      const camada = camadaRef.current
      camada.clearLayers()
      setNaoLocalizadas([])

      const cache = lerCache()
      const porLocalizar: CooperativaMapa[] = []

      const ajustar = () => {
        if (camada.getLayers().length > 0) mapa.fitBounds(camada.getBounds().pad(0.2), { maxZoom: 11 })
      }
      const marcar = (c: CooperativaMapa, par: Par) => {
        L.marker(par).addTo(camada).bindPopup(conteudoPopup(c))
      }

      // 1.ª passagem (imediata): coordenadas guardadas e já em cache.
      for (const c of cooperativas) {
        if (pontoValido(c.ponto)) {
          marcar(c, [c.ponto.lat, c.ponto.lng])
          continue
        }
        const termo = (c.localidade || '').trim()
        const emCache = termo ? cache[termo] : undefined
        if (emCache) marcar(c, emCache)
        else if (termo && emCache === undefined) porLocalizar.push(c)
        else setNaoLocalizadas((atual) => [...atual, c.nome])
      }
      ajustar()

      // 2.ª passagem: localiza as restantes, uma de cada vez (limite do serviço gratuito).
      if (porLocalizar.length === 0) return
      setALocalizar(true)
      for (const c of porLocalizar) {
        const termo = (c.localidade || '').trim()
        let par: Par | null | undefined
        for (const v of variantes(termo)) {
          par = await geocodificar(v)
          await espera(1000)
          if (cancelado) return
          if (par) break
        }
        if (par) {
          cache[termo] = par
          marcar(c, par)
        } else {
          if (par === null) cache[termo] = null
          setNaoLocalizadas((atual) => [...atual, c.nome])
        }
        guardarCache(cache)
      }
      if (cancelado) return
      ajustar()
      setALocalizar(false)
    }

    atualizar()
    return () => {
      cancelado = true
      setALocalizar(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cooperativas])

  return (
    <div style={{ margin: '1rem 0' }}>
      {erroMapa && <p className="form-mensagem form-mensagem--erro">{t('dir.mapaErro')}</p>}
      {aLocalizar && <p className="form-mensagem">{t('dir.mapaALocalizar')}</p>}
      <div ref={divRef} style={{ width: '100%', height: '420px', borderRadius: '12px', overflow: 'hidden' }} />
      {!aLocalizar && naoLocalizadas.length > 0 && (
        <p className="empty-state" style={{ marginTop: '0.75rem' }}>
          {t('dir.mapaNaoLocalizadas')}: {naoLocalizadas.join(', ')}.
        </p>
      )}
    </div>
  )
}
