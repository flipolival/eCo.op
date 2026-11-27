'use client'

import { useLocale } from '@/lib/i18n'
type Props = {
  paginaAtual: number
  totalPaginas: number
  onChange: (pagina: number) => void
}

export default function Paginacao({ paginaAtual, totalPaginas, onChange }: Props) {
  const { t } = useLocale()
  if (totalPaginas <= 1) return null

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', margin: '1.5rem 0' }}>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={paginaAtual <= 1}
        onClick={() => onChange(paginaAtual - 1)}
      >
        {t('pag.anterior')}
      </button>
      <span style={{ fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
        {t('pag.pagina')} {paginaAtual} {t('pag.de')} {totalPaginas}
      </span>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={paginaAtual >= totalPaginas}
        onClick={() => onChange(paginaAtual + 1)}
      >
        {t('pag.seguinte')}
      </button>
    </div>
  )
}
