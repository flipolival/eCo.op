'use client'

import { useLocale } from '@/lib/i18n'
import SeletorIdioma from './SeletorIdioma'

export default function RodapeApp() {
  const { t } = useLocale()

  return (
    <footer className="site-footer">
      <div className="site-footer-colunas">
        <div>
          <strong>eCo.op</strong>
          <p>{t('footer.descricao')}</p>
        </div>
        <div>
          <strong>{t('footer.explorar')}</strong>
          <a href="/produtos">{t('nav.mercado')}</a>
          <a href="/banco-servicos">{t('nav.bancoServicos')}</a>
          <a href="/biblioteca">{t('nav.biblioteca')}</a>
          <a href="/cadeia-circular">{t('nav.roteiro')}</a>
        </div>
        <div>
          <strong>{t('footer.comunidade')}</strong>
          <a href="/forum">{t('nav.forum')}</a>
          <a href="/#como-funciona">{t('footer.comoFunciona')}</a>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <a href="https://tinspirar.org" target="_blank" rel="noopener noreferrer">T'inspirar</a>
            <SeletorIdioma className="seletor-idioma-destaque" />
          </div>
        </div>
      </div>
      <p className="site-footer-linha">{t('footer.linha')}</p>
    </footer>
  )
}
