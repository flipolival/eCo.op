'use client'

import { useState, type ReactNode } from 'react'
import { useLocale } from '@/lib/i18n'

// Título "Membros" com uma seta para ocultar/mostrar a lista (só para quem está a ver a página).
export default function MembrosRecolhiveis({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  const { t } = useLocale()
  const [visivel, setVisivel] = useState(true)

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '2rem' }}>
        <button
          type="button"
          aria-expanded={visivel}
          aria-label={visivel ? t('membros.ocultar') : t('membros.mostrar')}
          title={visivel ? t('membros.ocultar') : t('membros.mostrar')}
          onClick={() => setVisivel((v) => !v)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '2rem',
            height: '2rem',
            padding: 0,
            background: 'transparent',
            border: 'none',
            borderRadius: '50%',
            color: 'var(--verde-oliva)',
            cursor: 'pointer',
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ transform: visivel ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s ease' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
        <h2 style={{ margin: 0 }}>{titulo}</h2>
      </div>
      {visivel && children}
    </>
  )
}
