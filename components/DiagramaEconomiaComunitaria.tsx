'use client'

import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import { TIPOS_ECONOMIA, totalDoRamo, totalGeral, type EconomiaPorRamo } from '@/lib/economiaComunitaria'
import { useLocale } from '@/lib/i18n'

type Props = {
  dados: EconomiaPorRamo
  /** Só para comunidades: ativa o link "Ver ajudadas" filtrado por comunidade. */
  comunidadeId?: string
  /** Para que entidade é o diagrama (muda só o texto quando não há atividade). */
  entidade?: 'comunidade' | 'cooperativa'
}

export default function DiagramaEconomiaComunitaria({ dados, comunidadeId, entidade = 'comunidade' }: Props) {
  const { t } = useLocale()
  const total = totalGeral(dados)
  const maximo = Math.max(1, ...RAMOS_JEIRA.map((r) => totalDoRamo(dados, r.valor)))
  const anguloPorSegmento = 360 / RAMOS_JEIRA.length

  const paresGradiente = RAMOS_JEIRA.map((r, i) => {
    const intensidade = totalDoRamo(dados, r.valor) / maximo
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
          margin: '0 auto 1rem',
          border: '3px solid var(--borda)',
        }}
      />
      <p style={{ textAlign: 'center', fontWeight: 600, margin: '0 0 1.5rem' }}>
        {total === 0 ? entidade === 'cooperativa' ? t('econcoop.semDados') : t('econ.semDados') : t('econ.totalAcoes', { n: total })}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.6rem' }}>
        {RAMOS_JEIRA.map((r) => {
          const totalRamo = totalDoRamo(dados, r.valor)
          const ajudadas = dados[r.valor]?.ajudada || 0
          const tiposComValor = TIPOS_ECONOMIA.filter((tp) => (dados[r.valor]?.[tp.valor] || 0) > 0)

          return (
            <div key={r.valor} className="produtor-box" style={{ textAlign: 'center' }}>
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

              {ajudadas > 0 && comunidadeId && (
                <a
                  href={`/ajudadas?comunidade=${comunidadeId}&ramo=${r.valor}`}
                  style={{ display: 'inline-block', marginTop: '0.4rem', fontSize: '0.85rem' }}
                >
                  {t('econ.verAjudadas')}
                </a>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
