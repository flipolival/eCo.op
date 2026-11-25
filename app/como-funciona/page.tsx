'use client'

import { useLocale } from '@/lib/i18n'

// Grupos de perguntas; os textos estão em lib/i18n.tsx (faq.g.*, faq.q*, faq.a*).
const GRUPOS = [
  { id: 'geral', perguntas: [1, 2, 3, 4] },
  { id: 'boletos', perguntas: [5, 6, 7] },
  { id: 'seccoes', perguntas: [8, 9, 10, 11, 12, 13] },
  { id: 'comunidades', perguntas: [14, 15] },
]

export default function ComoFuncionaPage() {
  const { t } = useLocale()

  return (
    <section className="form-page" style={{ maxWidth: 720 }}>
      <h1>{t('faq.titulo')}</h1>
      <p>{t('faq.intro')}</p>

      {GRUPOS.map((grupo) => (
        <div key={grupo.id} style={{ marginTop: '2rem' }}>
          <h2>{t(`faq.g.${grupo.id}`)}</h2>
          {grupo.perguntas.map((n) => (
            <details
              key={n}
              style={{
                background: 'white',
                border: '1px solid var(--borda)',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem 1rem',
                marginTop: '0.6rem',
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{t(`faq.q${n}`)}</summary>
              <p style={{ margin: '0.75rem 0 0' }}>{t(`faq.a${n}`)}</p>
            </details>
          ))}
        </div>
      ))}

      <p style={{ marginTop: '2rem' }}>
        {t('faq.maisDuvidas')} <a href="/contacto">{t('faq.contactoLink')}</a>.
      </p>
    </section>
  )
}
