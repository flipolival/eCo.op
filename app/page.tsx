'use client'

import { useLocale } from '@/lib/i18n'

export default function HomePage() {
  const { t } = useLocale()

  const SECCOES = [
    { href: '/produtos', titulo: t('home.seccoes.mercado.titulo'), descricao: t('home.seccoes.mercado.desc') },
    { href: '/banco-servicos', titulo: t('home.seccoes.banco.titulo'), descricao: t('home.seccoes.banco.desc') },
    { href: '/biblioteca', titulo: t('home.seccoes.biblioteca.titulo'), descricao: t('home.seccoes.biblioteca.desc') },
    { href: '/cadeia-circular', titulo: t('home.seccoes.roteiro.titulo'), descricao: t('home.seccoes.roteiro.desc') },
    { href: '/ajudadas', titulo: t('home.seccoes.jeira.titulo'), descricao: t('home.seccoes.jeira.desc') },
    { href: '/forum', titulo: t('home.forum.titulo'), descricao: t('home.forum.desc') },
  ]

  return (
    <>
      <section className="hero">
        <h1>{t('home.hero.titulo')}</h1>
        <p>{t('home.hero.texto')}</p>
        <div className="cta-group">
          <a className="btn btn-primary" href="/registo">{t('home.hero.criarConta')}</a>
          <a
            className="btn btn-secondary"
            href="/produtor/registo"
            style={{ color: 'var(--terra)', borderColor: 'var(--terra)' }}
          >
            {t('home.hero.venderAqui')}
          </a>
        </div>
      </section>

      <section className="how-it-works">
        <h2>{t('home.seccoes.titulo')}</h2>
        <div className="secoes-grid">
          {SECCOES.map((secao) => (
            <a key={secao.href} href={secao.href} className="secao-card">
              <h3>{secao.titulo}</h3>
              <p>{secao.descricao}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="about">
        <h2>{t('home.about.titulo')}</h2>
        <p>{t('home.about.p1')}</p>
        <a href="/sobre" className="btn btn-secondary">{t('home.saberMais')}</a>
      </section>
    </>
  )
}
