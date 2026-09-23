'use client'

import { useLocale } from '@/lib/i18n'

export default function ContactoPage() {
  const { t } = useLocale()

  return (
    <section className="form-page" style={{ textAlign: 'center' }}>
      <h1>{t('contacto.titulo')}</h1>
      <p>
        {t('contacto.texto')}{' '}
        <a href="mailto:apoio@ecoop-app.com">apoio@ecoop-app.com</a>
      </p>
      <p>
        {t('contacto.feedback').split('{forum}')[0]}
        <a href="/forum/novo">{t('contacto.forumLink')}</a>
        {t('contacto.feedback').split('{forum}')[1]}
      </p>
      <p>
        {t('contacto.despedida')}
        <br />
        {t('contacto.equipa')}
      </p>
    </section>
  )
}
