'use client'

import { useEffect, useRef, useState } from 'react'
import type { PontoMapa } from '@/lib/supabase'
import { geocodificarLocalidade } from '@/lib/geografia'
import { useLocale, tAtual } from '@/lib/i18n'
import type { LeafletObjeto, JanelaComLeaflet } from '@/lib/leaflet'

// Carrega o Leaflet (mapa) via CDN, só no browser — mesmo padrão usado
// no mapa de produtores, para não termos de adicionar a dependência ao projeto.
function carregarLeaflet(): Promise<LeafletObjeto> {
  return new Promise((resolve, reject) => {
    const janela = window as JanelaComLeaflet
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
    script.onerror = () => reject(new Error(tAtual('dir.mapaErro')))
    document.head.appendChild(script)
  })
}

const CENTRO_PORTUGAL: [number, number] = [39.6, -8.0]

type Props = {
  // Polígono já guardado (ao editar um perfil existente). Só é usado para
  // preencher o mapa na primeira vez que é montado.
  valorInicial?: PontoMapa[] | null
  // Chamado sempre que o polígono desenhado muda.
  onChange: (pontos: PontoMapa[]) => void
  // Opcional: liga o campo de pesquisa de localidade a um valor externo
  // (ex: o campo "Localidade" de um formulário), para que escrever aí
  // também navegue o mapa até essa zona.
  localidade?: string
  onLocalidadeChange?: (valor: string) => void
}

export default function DesenharRegiaoMapa({ valorInicial, onChange, localidade, onLocalidadeChange }: Props) {
  const { t } = useLocale()
  const mapaRef = useRef<HTMLDivElement>(null)
  const mapaInstancia = useRef<LeafletObjeto>(null)
  const poligonoLayer = useRef<LeafletObjeto>(null)
  const marcadoresLayer = useRef<LeafletObjeto>(null)
  const pontosIniciais = valorInicial && valorInicial.length >= 3 ? valorInicial : []
  const pontosRef = useRef<PontoMapa[]>(pontosIniciais)

  const [pronto, setPronto] = useState(false)
  const [pontos, setPontos] = useState<PontoMapa[]>(pontosIniciais)
  const [termoBuscaInterno, setTermoBuscaInterno] = useState(localidade ?? '')
  const [aProcurar, setAProcurar] = useState(false)
  const [erroBusca, setErroBusca] = useState('')
  const [candidato, setCandidato] = useState<{ lat: number; lon: number } | null>(null)
  const candidatoMarkerRef = useRef<LeafletObjeto>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const termoBusca = localidade !== undefined ? localidade : termoBuscaInterno

  function setTermoBusca(valor: string) {
    setTermoBuscaInterno(valor)
    onLocalidadeChange?.(valor)
  }

  // Monta o mapa uma única vez.
  useEffect(() => {
    let cancelado = false

    async function montar() {
      const L = await carregarLeaflet()
      if (cancelado || !mapaRef.current || mapaInstancia.current) return

      const mapa = L.map(mapaRef.current).setView(CENTRO_PORTUGAL, 6.3)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; colaboradores do OpenStreetMap',
        maxZoom: 18,
      }).addTo(mapa)

      poligonoLayer.current = L.polygon([], { color: '#4d5f4f', fillOpacity: 0.25 }).addTo(mapa)
      marcadoresLayer.current = L.layerGroup().addTo(mapa)

      mapa.on('click', (e: LeafletObjeto) => {
        const novoPonto = { lat: e.latlng.lat, lng: e.latlng.lng }
        pontosRef.current = [...pontosRef.current, novoPonto]
        redesenhar()
      })

      mapaInstancia.current = mapa

      // Se já havia um polígono guardado, desenha-o e ajusta o enquadramento.
      if (pontosRef.current.length >= 3) {
        redesenhar()
        const grupo = L.polygon(pontosRef.current.map((p) => [p.lat, p.lng]))
        mapa.fitBounds(grupo.getBounds().pad(0.3))
      }

      setPronto(true)
    }

    function redesenhar() {
      const L = (window as JanelaComLeaflet).L
      const mapa = mapaInstancia.current
      if (!L || !mapa) return

      const latlngs = pontosRef.current.map((p) => [p.lat, p.lng])
      poligonoLayer.current.setLatLngs(latlngs)

      marcadoresLayer.current.clearLayers()
      pontosRef.current.forEach((p) => {
        L.circleMarker([p.lat, p.lng], { radius: 5, color: '#4d5f4f', fillOpacity: 1 }).addTo(
          marcadoresLayer.current
        )
      })

      setPontos([...pontosRef.current])
      onChange([...pontosRef.current])
    }

    montar()

    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function apagarUltimoPonto() {
    pontosRef.current = pontosRef.current.slice(0, -1)
    aplicarESincronizar()
  }

  function limparTudo() {
    pontosRef.current = []
    aplicarESincronizar()
  }

  function aplicarESincronizar() {
    const L = (window as JanelaComLeaflet).L
    if (!L || !poligonoLayer.current || !marcadoresLayer.current) return

    poligonoLayer.current.setLatLngs(pontosRef.current.map((p) => [p.lat, p.lng]))
    marcadoresLayer.current.clearLayers()
    pontosRef.current.forEach((p) => {
      L.circleMarker([p.lat, p.lng], { radius: 5, color: '#4d5f4f', fillOpacity: 1 }).addTo(
        marcadoresLayer.current
      )
    })

    setPontos([...pontosRef.current])
    onChange([...pontosRef.current])
  }

  // Sempre que o texto da localidade muda, espera um pouco (para não
  // pesquisar a cada letra) e depois procura automaticamente as
  // coordenadas, mostrando-as no mapa como candidatas — só ficam
  // definitivas quando a pessoa confirmar.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!termoBusca.trim() || termoBusca.trim().length < 3 || !pronto) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears a stale search candidate when the query becomes invalid
      setCandidato(null)
      return
    }

    debounceRef.current = setTimeout(async () => {
      setAProcurar(true)
      setErroBusca('')
      const resultado = await geocodificarLocalidade(`${termoBusca}, Portugal`)
      setAProcurar(false)

      if (!resultado) {
        setErroBusca(t('drm.erroLocalidade'))
        setCandidato(null)
        return
      }

      setCandidato(resultado)

      const L = (window as JanelaComLeaflet).L
      if (L && mapaInstancia.current) {
        if (candidatoMarkerRef.current) {
          candidatoMarkerRef.current.setLatLng([resultado.lat, resultado.lon])
        } else {
          candidatoMarkerRef.current = L.circleMarker([resultado.lat, resultado.lon], {
            radius: 9,
            color: '#614051',
            fillColor: '#614051',
            fillOpacity: 0.5,
            dashArray: '4 4',
          }).addTo(mapaInstancia.current)
        }
        mapaInstancia.current.setView([resultado.lat, resultado.lon], 12)
      }
    }, 800)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termoBusca, pronto])

  function confirmarCandidato() {
    if (!candidato) return
    const L = (window as JanelaComLeaflet).L
    if (candidatoMarkerRef.current) {
      candidatoMarkerRef.current.setStyle({ color: '#4d5f4f', fillColor: '#4d5f4f', fillOpacity: 0.9, dashArray: undefined })
    }
    if (L && mapaInstancia.current) {
      mapaInstancia.current.setView([candidato.lat, candidato.lon], 13)
    }
    setCandidato(null)
  }

  function ignorarCandidato() {
    if (candidatoMarkerRef.current) {
      candidatoMarkerRef.current.remove()
      candidatoMarkerRef.current = null
    }
    setCandidato(null)
  }

  async function procurarLocalidade(e: React.FormEvent) {
    e.preventDefault()
    if (!termoBusca.trim() || !mapaInstancia.current) return

    if (debounceRef.current) clearTimeout(debounceRef.current)
    setAProcurar(true)
    setErroBusca('')
    const resultado = await geocodificarLocalidade(`${termoBusca}, Portugal`)
    setAProcurar(false)

    if (!resultado) {
      setErroBusca(t('drm.erroLocalidade'))
      return
    }

    const L = (window as JanelaComLeaflet).L
    if (L) {
      if (candidatoMarkerRef.current) {
        candidatoMarkerRef.current.setLatLng([resultado.lat, resultado.lon])
      } else {
        candidatoMarkerRef.current = L.circleMarker([resultado.lat, resultado.lon], {
          radius: 9,
          fillOpacity: 0.9,
        }).addTo(mapaInstancia.current)
      }
      candidatoMarkerRef.current.setStyle({ color: '#4d5f4f', fillColor: '#4d5f4f', fillOpacity: 0.9, dashArray: undefined })
    }

    setCandidato(null)
    mapaInstancia.current.setView([resultado.lat, resultado.lon], 13)
  }

  return (
    <div className="mapa-regiao">
      <p style={{ marginTop: 0, marginBottom: '0.5rem' }}>
        {t('drm.instrucoes')}
      </p>

      <div className="form-row" style={{ marginBottom: '0.5rem' }}>
        <input
          type="text"
          value={termoBusca}
          onChange={(e) => setTermoBusca(e.target.value)}
          placeholder={t('drm.placeholderLocalidade')}
          style={{ flex: 1 }}
        />
        <button type="button" className="btn btn-secondary" onClick={procurarLocalidade} disabled={aProcurar}>
          {aProcurar ? t('drm.aProcurar') : t('drm.mostrarNoMapa')}
        </button>
      </div>
      {erroBusca && <p className="form-mensagem form-mensagem--erro">{erroBusca}</p>}

      {candidato && (
        <div
          className="form-mensagem"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}
        >
          <span>{t('drm.encontramos')}</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary" onClick={confirmarCandidato}>
              {t('drm.confirmarLocalizacao')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={ignorarCandidato}>
              {t('drm.ignorar')}
            </button>
          </div>
        </div>
      )}

      <div ref={mapaRef} style={{ width: '100%', height: '360px', borderRadius: '12px', overflow: 'hidden' }} />

      <div className="form-row" style={{ marginTop: '0.5rem' }}>
        <button type="button" className="btn btn-secondary" onClick={apagarUltimoPonto} disabled={pontos.length === 0}>
          {t('drm.apagarUltimoPonto')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={limparTudo} disabled={pontos.length === 0}>
          {t('drm.limparRegiao')}
        </button>
      </div>

      <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
        {pontos.length === 0 && t('drm.aindaNaoDesenhaste')}
        {pontos.length > 0 && pontos.length < 3 && `${pontos.length} ${t('drm.pontosPrecisas')}`}
        {pontos.length >= 3 && `${t('drm.regiaoDefinida')} ${pontos.length} ${t('drm.pontos')}`}
      </p>
      {!pronto && <p className="form-mensagem">{t('drm.aCarregarMapa')}</p>}
    </div>
  )
}
