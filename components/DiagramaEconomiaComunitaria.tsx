'use client'

import { useRef, useState } from 'react'
import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import {
  TIPOS_ECONOMIA,
  linkDoRamo,
  totalDoRamo,
  totalGeral,
  type EconomiaPorRamo,
} from '@/lib/economiaComunitaria'
import { useLocale } from '@/lib/i18n'

type Props = {
  dados: EconomiaPorRamo
  /** Para comunidades: ativa os links "Ver ajudadas" e a página de atividades por ramo. */
  comunidadeId?: string
  /** Para cooperativas: ativa a página de atividades por ramo. */
  cooperativaId?: string
  /** Para que entidade é o diagrama (muda só o texto quando não há atividade). */
  entidade?: 'comunidade' | 'cooperativa'
}

// Uma cor por ramo, para a fatia e a legenda serem facilmente associadas.
const COR_RAMO: Record<string, string> = {
  alimentacao: '#6b8f4e',
  agua: '#4a90b8',
  habitacao: '#a67c52',
  saude: '#c0504d',
  educacao: '#d9a441',
  energia: '#e3c13b',
  transporte: '#7a6fa8',
  comunicacao: '#3f9e9a',
  outro: '#8a8f8a',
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

export default function DiagramaEconomiaComunitaria({
  dados,
  comunidadeId,
  cooperativaId,
  entidade = 'comunidade',
}: Props) {
  const { t } = useLocale()
  const caixaRef = useRef<HTMLDivElement>(null)
  const [ativo, setAtivo] = useState<string | null>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  const total = totalGeral(dados)
  const destino = { comunidadeId, cooperativaId }

  // Fatias: só os ramos com atividade, com ângulo proporcional ao seu peso no total.
  let acumulado = 0
  const fatias = RAMOS_JEIRA.map((r) => {
    const totalRamo = totalDoRamo(dados, r.valor)
    const fracao = total > 0 ? totalRamo / total : 0
    const inicio = acumulado * 360
    acumulado += fracao
    return { ramo: r, totalRamo, fracao, inicio, fim: acumulado * 360 }
  }).filter((f) => f.totalRamo > 0)

  const fatiaAtiva = fatias.find((f) => f.ramo.valor === ativo) || null

  function formatarPercentagem(fracao: number) {
    return (fracao * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })
  }

  function seguirRato(e: React.MouseEvent) {
    const caixa = caixaRef.current?.getBoundingClientRect()
    if (!caixa) return
    setPos({ x: e.clientX - caixa.left, y: e.clientY - caixa.top })
  }

  // Com o teclado (foco), a legenda aparece junto ao centro da fatia.
  function posicaoDaFatia(inicio: number, fim: number) {
    const p = ponto((inicio + fim) / 2, RAIO * 0.65)
    const caixa = caixaRef.current
    const svg = caixa?.querySelector('svg')
    if (!caixa || !svg) return { x: p.x, y: p.y }
    const rc = caixa.getBoundingClientRect()
    const rs = svg.getBoundingClientRect()
    const escala = rs.width / TAMANHO
    return { x: rs.left - rc.left + p.x * escala, y: rs.top - rc.top + p.y * escala }
  }

  function rotuloFatia(f: (typeof fatias)[number]) {
    return `${nomeDoRamo(f.ramo.valor, t)}: ${t('econ.fatia', {
      n: f.totalRamo,
      p: formatarPercentagem(f.fracao),
    })}`
  }

  return (
    <div>
      <div
        ref={caixaRef}
        onMouseMove={seguirRato}
        style={{ position: 'relative', width: TAMANHO, maxWidth: '100%', margin: '0 auto 1rem' }}
      >
        <svg
          viewBox={`0 0 ${TAMANHO} ${TAMANHO}`}
          width="100%"
          role="group"
          aria-label={t('econ.titulo')}
          style={{ display: 'block', overflow: 'visible' }}
        >
          {total === 0 ? (
            <circle cx={CENTRO} cy={CENTRO} r={RAIO} fill="var(--borda)" opacity={0.5} aria-hidden="true" />
          ) : (
            fatias.map((f) => {
              const cor = COR_RAMO[f.ramo.valor] || COR_RAMO.outro
              const href = linkDoRamo(f.ramo.valor, destino)
              const destacada = ativo === f.ramo.valor
              const esbatida = ativo !== null && !destacada

              // Se um só ramo tem toda a atividade, a fatia é o círculo inteiro.
              const forma =
                fatias.length === 1 ? (
                  <circle cx={CENTRO} cy={CENTRO} r={RAIO} fill={cor} stroke="var(--fundo, #fff)" strokeWidth={1.5} />
                ) : (
                  <path d={caminhoFatia(f.inicio, f.fim)} fill={cor} stroke="var(--fundo, #fff)" strokeWidth={1.5} />
                )

              // Ao destacar, a fatia afasta-se ligeiramente do centro.
              const meio = (f.inicio + f.fim) / 2
              const desloc = destacada && fatias.length > 1 ? ponto(meio, 6) : { x: CENTRO, y: CENTRO }

              const props = {
                onMouseEnter: () => setAtivo(f.ramo.valor),
                onMouseLeave: () => setAtivo(null),
                onFocus: () => {
                  setAtivo(f.ramo.valor)
                  setPos(posicaoDaFatia(f.inicio, f.fim))
                },
                onBlur: () => setAtivo(null),
                style: {
                  cursor: href ? 'pointer' : 'default',
                  opacity: esbatida ? 0.55 : 1,
                  transform: `translate(${(desloc.x - CENTRO).toFixed(2)}px, ${(desloc.y - CENTRO).toFixed(2)}px)`,
                  transition: 'transform 0.15s ease, opacity 0.15s ease',
                  outline: 'none',
                } as React.CSSProperties,
              }

              return href ? (
                <a key={f.ramo.valor} href={href} aria-label={rotuloFatia(f)} {...props}>
                  {forma}
                </a>
              ) : (
                <g key={f.ramo.valor} tabIndex={0} role="img" aria-label={rotuloFatia(f)} {...props}>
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
              <span aria-hidden="true">{fatiaAtiva.ramo.emoji}</span> {nomeDoRamo(fatiaAtiva.ramo.valor, t)}
            </div>
            <div>
              {t('econ.fatia', { n: fatiaAtiva.totalRamo, p: formatarPercentagem(fatiaAtiva.fracao) })}
            </div>
            {linkDoRamo(fatiaAtiva.ramo.valor, destino) && (
              <div style={{ opacity: 0.8, fontSize: '0.78rem' }}>{t('econ.cliqueParaVer')}</div>
            )}
          </div>
        )}
      </div>

      <p style={{ textAlign: 'center', fontWeight: 600, margin: '0 0 1.5rem' }}>
        {total === 0 ? entidade === 'cooperativa' ? t('econcoop.semDados') : t('econ.semDados') : t('econ.totalAcoes', { n: total })}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.6rem' }}>
        {RAMOS_JEIRA.map((r) => {
          const totalRamo = totalDoRamo(dados, r.valor)
          const ajudadas = dados[r.valor]?.ajudada || 0
          const tiposComValor = TIPOS_ECONOMIA.filter((tp) => (dados[r.valor]?.[tp.valor] || 0) > 0)
          const hrefRamo = totalRamo > 0 ? linkDoRamo(r.valor, destino) : null

          return (
            <div
              key={r.valor}
              className="produtor-box"
              style={{ textAlign: 'center', borderTop: `4px solid ${COR_RAMO[r.valor] || COR_RAMO.outro}` }}
            >
              <div style={{ fontSize: '1.5rem' }}>{r.emoji}</div>
              <div style={{ fontWeight: 600 }}>{nomeDoRamo(r.valor, t)}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{totalRamo}</div>

              {tiposComValor.length > 0 && (
                <ul
                  style={{
                    listStyle: 'none',
                    margin: '0.4rem 0 0',
                    padding: 0,
                    color: 'var(--texto-suave)',
                    fontSize: '0.85rem',
                    textAlign: 'left',
                  }}
                >
                  {tiposComValor.map((tp) => (
                    <li key={tp.valor} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <span>
                        <span aria-hidden="true">{tp.emoji}</span> {t(`econ.tipo.${tp.valor}`)}
                      </span>
                      <strong>{dados[r.valor]?.[tp.valor]}</strong>
                    </li>
                  ))}
                </ul>
              )}

              {hrefRamo && (
                <div>
                  <a href={hrefRamo} style={{ display: 'inline-block', marginTop: '0.4rem', fontSize: '0.85rem' }}>
                    {t('econ.verAtividades')}
                  </a>
                </div>
              )}

              {ajudadas > 0 && comunidadeId && (
                <div>
                  <a
                    href={`/ajudadas?comunidade=${comunidadeId}&ramo=${r.valor}`}
                    style={{ display: 'inline-block', marginTop: '0.4rem', fontSize: '0.85rem' }}
                  >
                    {t('econ.verAjudadas')}
                  </a>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
