'use client'

import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import {
  TIPOS_ECONOMIA,
  linkDoRamo,
  totalDoRamo,
  totalGeral,
  type EconomiaPorRamo,
} from '@/lib/economiaComunitaria'
import { useLocale } from '@/lib/i18n'
import GraficoCircular from '@/components/GraficoCircular'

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

export default function DiagramaEconomiaComunitaria({
  dados,
  comunidadeId,
  cooperativaId,
  entidade = 'comunidade',
}: Props) {
  const { t } = useLocale()
  const total = totalGeral(dados)
  const destino = { comunidadeId, cooperativaId }

  return (
    <div>
      <GraficoCircular
        titulo={t('econ.titulo')}
        fatias={RAMOS_JEIRA.map((r) => ({
          id: r.valor,
          rotulo: nomeDoRamo(r.valor, t),
          emoji: r.emoji,
          cor: COR_RAMO[r.valor] || COR_RAMO.outro,
          valor: totalDoRamo(dados, r.valor),
        }))}
        hrefDe={(ramo) => linkDoRamo(ramo, destino)}
        textoClique={t('econ.cliqueParaVer')}
      />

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
