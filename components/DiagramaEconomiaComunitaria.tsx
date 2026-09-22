'use client'

import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import { useLocale } from '@/lib/i18n'

type Props = {
  contagem: Record<string, number>
  comunidadeId: string
}

export default function DiagramaEconomiaComunitaria({ contagem, comunidadeId }: Props) {
  const { t } = useLocale()
  const maximo = Math.max(1, ...RAMOS_JEIRA.map((r) => contagem[r.valor] || 0))
  const anguloPorSegmento = 360 / RAMOS_JEIRA.length

  const paresGradiente = RAMOS_JEIRA.map((r, i) => {
    const intensidade = (contagem[r.valor] || 0) / maximo
    const opacidade = (0.12 + intensidade * 0.88).toFixed(2)
    const inicio = (i * anguloPorSegmento).toFixed(2)
    const fim = ((i + 1) * anguloPorSegmento).toFixed(2)
    return `rgba(77, 95, 79, ${opacidade}) ${inicio}deg ${fim}deg`
  })

  return (
    <div>
      <div
        aria-hidden="true"
        style={{
          width: 220,
          height: 220,
          borderRadius: '50%',
          background: `conic-gradient(${paresGradiente.join(', ')})`,
          margin: '0 auto 1.5rem',
          border: '3px solid var(--borda)',
        }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.6rem' }}>
        {RAMOS_JEIRA.map((r) => {
          const n = contagem[r.valor] || 0
          return (
            <a
              key={r.valor}
              href={`/ajudadas?comunidade=${comunidadeId}&ramo=${r.valor}`}
              className="produtor-box"
              style={{ textAlign: 'center', textDecoration: 'none', display: 'block' }}
            >
              <div style={{ fontSize: '1.5rem' }}>{r.emoji}</div>
              <div style={{ fontWeight: 600 }}>{nomeDoRamo(r.valor, t)}</div>
              <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                {n} {n === 1 ? t('econ.projeto') : t('econ.projetos')}
              </div>
            </a>
          )
        })}
      </div>
    </div>
  )
}
