'use client'

import { useState, type ReactNode } from 'react'
import { useLocale } from '@/lib/i18n'

// Título "Membros" com um botão para ocultar/mostrar a lista (só para quem está a ver a página).
export default function MembrosRecolhiveis({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  const { t } = useLocale()
  const [visivel, setVisivel] = useState(true)

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '2rem' }}>
        <h2 style={{ margin: 0 }}>{titulo}</h2>
        <button type="button" className="btn btn-secondary" aria-expanded={visivel} onClick={() => setVisivel((v) => !v)}>
          {visivel ? t('membros.ocultar') : t('membros.mostrar')}
        </button>
      </div>
      {visivel && children}
    </>
  )
}
