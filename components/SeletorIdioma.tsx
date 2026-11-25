'use client'

import { useLocale } from '@/lib/i18n'

export default function SeletorIdioma({ className }: { className?: string }) {
  const { idioma, setIdioma } = useLocale()

  return (
    <div className={className} style={{ display: 'flex', gap: '0.3rem' }}>
      <button
        type="button"
        onClick={() => setIdioma('pt')}
        aria-current={idioma === 'pt' ? 'true' : undefined}
        className="seletor-idioma-botao"
        style={{ fontWeight: idioma === 'pt' ? 700 : 400, textDecoration: idioma === 'pt' ? 'underline' : 'none' }}
      >
        PT
      </button>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        onClick={() => setIdioma('en')}
        aria-current={idioma === 'en' ? 'true' : undefined}
        className="seletor-idioma-botao"
        style={{ fontWeight: idioma === 'en' ? 700 : 400, textDecoration: idioma === 'en' ? 'underline' : 'none' }}
      >
        EN
      </button>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        onClick={() => setIdioma('es')}
        aria-current={idioma === 'es' ? 'true' : undefined}
        className="seletor-idioma-botao"
        style={{ fontWeight: idioma === 'es' ? 700 : 400, textDecoration: idioma === 'es' ? 'underline' : 'none' }}
      >
        ES
      </button>
    </div>
  )
}
