'use client'

import { useLocale } from '@/lib/i18n'
import SeletorIdioma from './SeletorIdioma'

export default function RodapeApp() {
  const { t } = useLocale()

  return (
    <footer className="site-footer">
      <div className="site-footer-colunas">
        <div>
          <strong>{t('footer.explorar')}</strong>
          <a href="/produtos">{t('nav.mercado')}</a>
          <a href="/banco-servicos">{t('nav.bancoServicos')}</a>
          <a href="/biblioteca">{t('nav.biblioteca')}</a>
          <a href="/cadeia-circular">{t('nav.roteiro')}</a>
          <a href="/ajudadas">{t('nav.jeira')}</a>
        </div>
        <a href="/" className="site-footer-logo site-footer-logo--meio">
          <img src="/logo.png" alt="Logo eCo.op" />
        </a>
        <div>
          <strong>{t('footer.comunidade')}</strong>
          <a href="/forum">{t('nav.forum')}</a>
          <a href="/#como-funciona">{t('footer.comoFunciona')}</a>
          <a href="https://tinspirar.org" target="_blank" rel="noopener noreferrer">T'inspirar</a>
        </div>
      </div>
      <div className="site-footer-linha-wrapper">
        <p className="site-footer-linha">{t('footer.linha')}</p>
        <SeletorIdioma className="seletor-idioma-destaque" />
      </div>
      <a href="/" className="site-footer-logo site-footer-logo--fim">
        <img src="/logo.png" alt="Logo eCo.op" />
      </a>
    </footer>
  )
}
