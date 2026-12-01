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
  // Ponto já guardado (ao editar). Só é usado para preencher o mapa na
  // primeira vez que é montado.
  valorInicial?: PontoMapa | null
  // Chamado sempre que o ponto muda (null quando é limpo).
  onChange: (ponto: PontoMapa | null) => void
  // Opcional: liga o campo de pesquisa de localidade a um valor externo
  // (ex: o campo "Localidade" de um formulário), para que escrever aí
  // também navegue o mapa até essa zona.
  localidade?: string
  onLocalidadeChange?: (valor: string) => void
}

export default function SelecionarPontoMapa({ valorInicial, onChange, localidade, onLocalidadeChange }: Props) {
  const { t } = useLocale()
  const mapaRef = useRef<HTMLDivElement>(null)
  const mapaInstancia = useRef<LeafletObjeto>(null)
  const marcadorRef = useRef<LeafletObjeto>(null)
  const pontoInicial = valorInicial || null
  const pontoRef = useRef<PontoMapa | null>(pontoInicial)

  const [pronto, setPronto] = useState(false)
  const [ponto, setPonto] = useState<PontoMapa | null>(pontoInicial)
  const [termoBuscaInterno, setTermoBuscaInterno] = useState(localidade ?? '')
  const [aProcurar, setAProcurar] = useState(false)
  const [erroBusca, setErroBusca] = useState('')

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

      mapa.on('click', (e: LeafletObjeto) => {
        definirPonto({ lat: e.latlng.lat, lng: e.latlng.lng })
      })

      mapaInstancia.current = mapa

      if (pontoRef.current) {
        desenharMarcador(pontoRef.current)
        mapa.setView([pontoRef.current.lat, pontoRef.current.lng], 13)
      }

      setPronto(true)
    }

    function desenharMarcador(p: PontoMapa) {
      const L = (window as JanelaComLeaflet).L
      const mapa = mapaInstancia.current
      if (!L || !mapa) return

      if (marcadorRef.current) {
        marcadorRef.current.setLatLng([p.lat, p.lng])
      } else {
        marcadorRef.current = L.marker([p.lat, p.lng], { draggable: true }).addTo(mapa)
        marcadorRef.current.on('dragend', () => {
          const posicao = marcadorRef.current.getLatLng()
          definirPonto({ lat: posicao.lat, lng: posicao.lng })
        })
      }
    }

    function definirPonto(p: PontoMapa) {
      pontoRef.current = p
      desenharMarcador(p)
      setPonto(p)
      onChange(p)
    }

    montar()

    return () => {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function limparPonto() {
    if (marcadorRef.current) {
      marcadorRef.current.remove()
      marcadorRef.current = null
    }
    pontoRef.current = null
    setPonto(null)
    onChange(null)
  }

  // Sempre que o texto da localidade muda, espera um pouco (para não
  // pesquisar a cada letra) e depois procura automaticamente as
  // coordenadas, mostrando-as no mapa como candidatas — só ficam
  // definitivas quando a pessoa confirmar.
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [candidato, setCandidato] = useState<{ lat: number; lon: number } | null>(null)
  const candidatoMarkerRef = useRef<LeafletObjeto>(null)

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
        mapaInstancia.current.setView([resultado.lat, resultado.lon], 13)
      }
    }, 800)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termoBusca, pronto])

  function confirmarCandidato() {
    if (!candidato) return
    if (candidatoMarkerRef.current) {
      candidatoMarkerRef.current.remove()
      candidatoMarkerRef.current = null
    }
    const p = { lat: candidato.lat, lng: candidato.lon }
    pontoRef.current = p
    setPonto(p)
    onChange(p)

    const L = (window as JanelaComLeaflet).L
    const mapa = mapaInstancia.current
    if (L && mapa) {
      if (marcadorRef.current) {
        marcadorRef.current.setLatLng([p.lat, p.lng])
      } else {
        marcadorRef.current = L.marker([p.lat, p.lng], { draggable: true }).addTo(mapa)
        marcadorRef.current.on('dragend', () => {
          const posicao = marcadorRef.current.getLatLng()
          const novoPonto = { lat: posicao.lat, lng: posicao.lng }
          pontoRef.current = novoPonto
          setPonto(novoPonto)
          onChange(novoPonto)
        })
      }
      mapa.setView([p.lat, p.lng], 14)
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

  return (
    <div className="mapa-regiao">
      <p style={{ marginTop: 0, marginBottom: '0.5rem' }}>
        {t('spm.instrucoes')}
      </p>

      <div className="form-row" style={{ marginBottom: '0.5rem' }}>
        <input
          type="text"
          value={termoBusca}
          onChange={(e) => setTermoBusca(e.target.value)}
          placeholder={t('drm.placeholderLocalidade')}
          style={{ flex: 1 }}
        />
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
        <button type="button" className="btn btn-secondary" onClick={limparPonto} disabled={!ponto}>
          {t('spm.limparPonto')}
        </button>
      </div>

      <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
        {!ponto && t('spm.aindaNaoEscolheste')}
        {ponto && t('spm.localDefinido')}
      </p>
      {!pronto && <p className="form-mensagem">{t('drm.aCarregarMapa')}</p>}
    </div>
  )
}
