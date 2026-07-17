'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Produtor } from '@/lib/supabase'

// Carrega o Leaflet (mapa) via CDN, só no browser — evita ter de
// adicionar a dependência ao projeto e mantém o bundle mais leve.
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

// Procura as coordenadas de uma localidade/concelho através do serviço
// gratuito de geocodificação do OpenStreetMap (Nominatim).
async function geocodificar(termo: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const resposta = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pt&q=${encodeURIComponent(termo)}`
    )
    const dados = await resposta.json()
    if (dados && dados[0]) {
      return { lat: parseFloat(dados[0].lat), lon: parseFloat(dados[0].lon) }
    }
    return null
  } catch {
    return null
  }
}

export default function MapaProdutoresPage() {
  const mapaRef = useRef<HTMLDivElement>(null)
  const mapaInstancia = useRef<any>(null)

  const [produtores, setProdutores] = useState<Produtor[]>([])
  const [loading, setLoading] = useState(true)
  const [aLocalizar, setALocalizar] = useState(false)
  const [semLocalizacao, setSemLocalizacao] = useState<Produtor[]>([])
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('produtores')
        .select('*')
        .eq('aprovado', true)
        .order('nome_negocio')

      if (error) {
        console.error(error)
        setErro('Não foi possível carregar os produtores.')
        setLoading(false)
        return
      }

      setProdutores((data as unknown as Produtor[]) || [])
      setLoading(false)
    }
    carregar()
  }, [])

  useEffect(() => {
    if (loading || produtores.length === 0 || !mapaRef.current) return

    let cancelado = false

    async function montarMapa() {
      setALocalizar(true)
      const L = await carregarLeaflet()
      if (cancelado || !mapaRef.current) return

      if (!mapaInstancia.current) {
        mapaInstancia.current = L.map(mapaRef.current).setView([39.6, -8.0], 6.3)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; colaboradores do OpenStreetMap',
          maxZoom: 18,
        }).addTo(mapaInstancia.current)
      }

      const semCoordenadas: Produtor[] = []
      const marcadores: any[] = []
      const cacheGeocodificacao = new Map<string, { lat: number; lon: number } | null>()

      for (const produtor of produtores) {
        const termoBusca = [produtor.localidade, produtor.concelho, 'Portugal'].filter(Boolean).join(', ')
        if (!termoBusca || termoBusca === 'Portugal') {
          semCoordenadas.push(produtor)
          continue
        }

        let coordenadas = cacheGeocodificacao.get(termoBusca)
        if (coordenadas === undefined) {
          coordenadas = await geocodificar(termoBusca)
          cacheGeocodificacao.set(termoBusca, coordenadas)
          // Respeita o limite de utilização razoável do serviço gratuito do Nominatim.
          await new Promise((r) => setTimeout(r, 1000))
        }

        if (cancelado) return

        if (!coordenadas) {
          semCoordenadas.push(produtor)
          continue
        }

        const nome = produtor.nome_negocio || produtor.nome
        const marcador = L.marker([coordenadas.lat, coordenadas.lon]).addTo(mapaInstancia.current)
        marcador.bindPopup(
          `<strong><a href="/produtores/${produtor.id}">${nome}</a></strong><br/>${produtor.localidade || ''}${produtor.concelho ? ', ' + produtor.concelho : ''}<br/><a href="/produtores/${produtor.id}">Ver perfil</a>`
        )
        marcadores.push(marcador)
      }

      if (cancelado) return

      if (marcadores.length > 0) {
        const grupo = L.featureGroup(marcadores)
        mapaInstancia.current.fitBounds(grupo.getBounds().pad(0.2))
      }

      setSemLocalizacao(semCoordenadas)
      setALocalizar(false)
    }

    montarMapa()

    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, produtores])

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <h1>Mapa de produtores</h1>
        <a href="/produtos" className="btn btn-secondary">Voltar aos produtos</a>
      </div>

      <p style={{ marginTop: 0 }}>
        Explora todos os produtores registados e aprovados, espalhados pelo país. Clica num
        marcador para veres o nome e o link para o perfil do produtor.
      </p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {loading ? (
        <p>A carregar produtores...</p>
      ) : produtores.length === 0 ? (
        <p className="empty-state">Ainda não há produtores aprovados para mostrar no mapa.</p>
      ) : (
        <>
          {aLocalizar && <p className="form-mensagem">A localizar produtores no mapa...</p>}
          <div ref={mapaRef} style={{ width: '100%', height: '520px', borderRadius: '12px', overflow: 'hidden' }} />

          {!aLocalizar && semLocalizacao.length > 0 && (
            <p className="empty-state" style={{ marginTop: '1rem' }}>
              Não foi possível localizar no mapa: {semLocalizacao.map((p) => p.nome_negocio || p.nome).join(', ')}.
            </p>
          )}
        </>
      )}
    </section>
  )
}
