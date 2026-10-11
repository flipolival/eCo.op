'use client'

import { useRef, useState } from 'react'
import { useLocale } from '@/lib/i18n'

export type FatiaGrafico = {
  id: string
  rotulo: string
  emoji: string
  cor: string
  valor: number
}

type Props = {
  fatias: FatiaGrafico[]
  /** Descrição acessível do gráfico. */
  titulo: string
  /** Se devolver um endereço, a fatia é um link. */
  hrefDe?: (id: string) => string | null
  /** Alternativa a hrefDe: chamada ao clicar (ou Enter/Espaço) numa fatia. */
  aoSelecionar?: (id: string) => void
  /** Fatia atualmente escolhida (fica destacada). */
  selecionada?: string | null
  /** Linha extra da legenda quando a fatia é clicável. */
  textoClique?: string
}

const TAMANHO = 220
const CENTRO = TAMANHO / 2
const RAIO = 104

function ponto(angulo: number, raio: number) {
  // 0° = topo, a crescer no sentido dos ponteiros do relógio.
  const rad = ((angulo - 90) * Math.PI) / 180
  return { x: CENTRO + raio * Math.cos(rad), y: CENTRO + raio * Math.sin(rad) }
}

function caminhoFatia(inicio: number, fim: number) {
  const a = ponto(inicio, RAIO)
  const b = ponto(fim, RAIO)
  const grande = fim - inicio > 180 ? 1 : 0
  return `M ${CENTRO} ${CENTRO} L ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${RAIO} ${RAIO} 0 ${grande} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`
}

/** Gráfico circular com fatias proporcionais, legenda ao passar o rato e fatias clicáveis. */
export default function GraficoCircular({ fatias, titulo, hrefDe, aoSelecionar, selecionada, textoClique }: Props) {
  const { t } = useLocale()
  const caixaRef = useRef<HTMLDivElement>(null)
  const [ativo, setAtivo] = useState<string | null>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  const comValor = fatias.filter((f) => f.valor > 0)
  const total = comValor.reduce((s, f) => s + f.valor, 0)

  const calculadas = comValor.map((f, i) => {
    const antes = comValor.slice(0, i).reduce((soma, x) => soma + x.valor, 0)
    const inicio = (antes / total) * 360
    const fim = ((antes + f.valor) / total) * 360
    return { ...f, fracao: f.valor / total, inicio, fim }
  })
  const fatiaAtiva = calculadas.find((f) => f.id === ativo) || null

  const percentagem = (fracao: number) => (fracao * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })
  const textoFatia = (f: (typeof calculadas)[number]) => t('econ.fatia', { n: f.valor, p: percentagem(f.fracao) })
  const clicavel = (id: string) => !!hrefDe?.(id) || !!aoSelecionar

  function seguirRato(e: React.MouseEvent) {
    const caixa = caixaRef.current?.getBoundingClientRect()
    if (caixa) setPos({ x: e.clientX - caixa.left, y: e.clientY - caixa.top })
  }

  // Com o teclado (foco), a legenda aparece junto ao centro da fatia.
  function posicaoDaFatia(inicio: number, fim: number) {
    const p = ponto((inicio + fim) / 2, RAIO * 0.65)
    const caixa = caixaRef.current
    const svg = caixa?.querySelector('svg')
    if (!caixa || !svg) return p
    const rc = caixa.getBoundingClientRect()
    const rs = svg.getBoundingClientRect()
    const escala = rs.width / TAMANHO
    return { x: rs.left - rc.left + p.x * escala, y: rs.top - rc.top + p.y * escala }
  }

  return (
    <div ref={caixaRef} onMouseMove={seguirRato} style={{ position: 'relative', width: TAMANHO, maxWidth: '100%', margin: '0 auto 1rem' }}>
      <svg viewBox={`0 0 ${TAMANHO} ${TAMANHO}`} width="100%" role="group" aria-label={titulo} style={{ display: 'block', overflow: 'visible' }}>
        {total === 0 ? (
          <circle cx={CENTRO} cy={CENTRO} r={RAIO} fill="var(--borda)" opacity={0.5} aria-hidden="true" />
        ) : (
          calculadas.map((f) => {
            const href = hrefDe?.(f.id) || null
            const destacada = ativo === f.id || selecionada === f.id
            const esbatida = (ativo !== null || !!selecionada) && !destacada

            // Se uma só fatia tem tudo, é o círculo inteiro.
            const forma =
              calculadas.length === 1 ? (
                <circle cx={CENTRO} cy={CENTRO} r={RAIO} fill={f.cor} stroke="var(--fundo, #fff)" strokeWidth={1.5} />
              ) : (
                <path d={caminhoFatia(f.inicio, f.fim)} fill={f.cor} stroke="var(--fundo, #fff)" strokeWidth={1.5} />
              )

            // Ao destacar, a fatia afasta-se ligeiramente do centro.
            const desloc = destacada && calculadas.length > 1 ? ponto((f.inicio + f.fim) / 2, 6) : { x: CENTRO, y: CENTRO }

            const comuns = {
              'aria-label': `${f.rotulo}: ${textoFatia(f)}`,
              onMouseEnter: () => setAtivo(f.id),
              onMouseLeave: () => setAtivo(null),
              onFocus: () => {
                setAtivo(f.id)
                setPos(posicaoDaFatia(f.inicio, f.fim))
              },
              onBlur: () => setAtivo(null),
              style: {
                cursor: clicavel(f.id) ? 'pointer' : 'default',
                opacity: esbatida ? 0.55 : 1,
                transform: `translate(${(desloc.x - CENTRO).toFixed(2)}px, ${(desloc.y - CENTRO).toFixed(2)}px)`,
                transition: 'transform 0.15s ease, opacity 0.15s ease',
                outline: 'none',
              } as React.CSSProperties,
            }

            if (href) {
              return (
                <a key={f.id} href={href} {...comuns}>
                  {forma}
                </a>
              )
            }
            if (aoSelecionar) {
              return (
                <g
                  key={f.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selecionada === f.id}
                  onClick={() => aoSelecionar(f.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      aoSelecionar(f.id)
                    }
                  }}
                  {...comuns}
                >
                  {forma}
                </g>
              )
            }
            return (
              <g key={f.id} tabIndex={0} role="img" {...comuns}>
                {forma}
              </g>
            )
          })
        )}
      </svg>

      {fatiaAtiva && pos && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            left: pos.x,
            top: pos.y,
            transform: 'translate(-50%, calc(-100% - 12px))',
            background: 'var(--texto, #2b2b2b)',
            color: 'var(--fundo, #fff)',
            padding: '0.4rem 0.7rem',
            borderRadius: 8,
            fontSize: '0.85rem',
            lineHeight: 1.35,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
            zIndex: 10,
          }}
        >
          <div style={{ fontWeight: 600 }}>
            <span aria-hidden="true">{fatiaAtiva.emoji}</span> {fatiaAtiva.rotulo}
          </div>
          <div>{textoFatia(fatiaAtiva)}</div>
          {textoClique && clicavel(fatiaAtiva.id) && <div style={{ opacity: 0.8, fontSize: '0.78rem' }}>{textoClique}</div>}
        </div>
      )}
    </div>
  )
}
