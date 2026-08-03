'use client'

import { useLocale } from '@/lib/i18n'

export default function SobrePage() {
  const { t } = useLocale()

  return (
    <>
      <section className="about">
        <h2>{t('home.about.titulo')}</h2>
        <p>{t('home.about.p1')}</p>
        <p>{t('home.about.p2')}</p>
        <p>{t('home.about.p3')}</p>
        <p>{t('home.about.p4')}</p>
        <p>{t('home.about.ajudadas')}</p>
        <p>{t('home.about.p5')}</p>
        <p>{t('home.about.p6')}</p>
      </section>

      <section className="about">
        <h2>{t('home.tinspirar.titulo')}</h2>
        <p>{t('home.tinspirar.p1')}</p>
        <p>{t('home.tinspirar.p2')}</p>
        <p>{t('home.tinspirar.p3')}</p>
        <p>
          {t('home.tinspirar.p4')}{' '}
          <a href="https://redecoopintegral.org" target="_blank" rel="noopener noreferrer">
            {t('home.tinspirar.linkTexto')}
          </a>.
        </p>
      </section>

      <section style={{ padding: '0 2rem 3rem' }}>
        <a href="/" className="btn btn-secondary">{t('sobre.voltarInicio')}</a>
      </section>
    </>
  )
}
