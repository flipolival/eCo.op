'use client'

import { useLocale } from '@/lib/i18n'
import {
  IconeCarrinho,
  IconeRelogio,
  IconeCaixa,
  IconeReciclagem,
  IconeJeira,
  IconeConversa,
} from '@/components/Icones'

export default function SobrePage() {
  const { t } = useLocale()

  return (
    <>
      <section className="about">
        <h2>{t('home.about.titulo')}</h2>
        <p>{t('home.about.intro')}</p>
        <ul className="about-lista-seccoes">
          <li><IconeCarrinho /> <span>{t('home.about.item.mercado')}</span></li>
          <li><IconeRelogio /> <span>{t('home.about.item.banco')}</span></li>
          <li><IconeCaixa /> <span>{t('home.about.item.biblioteca')}</span></li>
          <li><IconeReciclagem /> <span>{t('home.about.item.roteiro')}</span></li>
          <li><IconeJeira /> <span>{t('home.about.item.ajudadas')}</span></li>
          <li><IconeConversa /> <span>{t('home.about.item.forum')}</span></li>
        </ul>
        <p>{t('home.about.fecho')}</p>
      </section>

      <section className="about">
        <h2>{t('home.boletos.titulo')}</h2>
        <p>{t('home.boletos.p1')}</p>
        <p>{t('home.boletos.p2')}</p>
        <p>{t('home.boletos.p3')}</p>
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

    </>
  )
}
