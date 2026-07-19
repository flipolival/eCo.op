'use client'

import { useLocale } from '@/lib/i18n'
import SeletorIdioma from '@/components/SeletorIdioma'

export default function HomePage() {
  const { t } = useLocale()

  const SECCOES = [
    { href: '/produtos', titulo: t('home.seccoes.mercado.titulo'), descricao: t('home.seccoes.mercado.desc') },
    { href: '/banco-servicos', titulo: t('home.seccoes.banco.titulo'), descricao: t('home.seccoes.banco.desc') },
    { href: '/biblioteca', titulo: t('home.seccoes.biblioteca.titulo'), descricao: t('home.seccoes.biblioteca.desc') },
    { href: '/cadeia-circular', titulo: t('home.seccoes.roteiro.titulo'), descricao: t('home.seccoes.roteiro.desc') },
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
        <p>{t('home.about.p2')}</p>
        <p>{t('home.about.p3')}</p>
        <p>{t('home.about.p4')}</p>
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

      <div style={{ display: 'flex', justifyContent: 'flex-start', padding: '1rem 0 2rem' }}>
        <SeletorIdioma />
      </div>
    </>
  )
}
