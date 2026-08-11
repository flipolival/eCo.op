'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { categorizarPesquisa, type CategoriaPesquisa } from '@/lib/pesquisaGeral'

export default function HomePage() {
  const { t } = useLocale()
  const router = useRouter()
  const [termo, setTermo] = useState('')
  const [opcoes, setOpcoes] = useState<CategoriaPesquisa[] | null>(null)
  const [autenticado, setAutenticado] = useState<boolean | null>(null)
  const [tipo, setTipo] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      setAutenticado(!!data.user)
      if (data.user) {
        supabase
          .from('perfis')
          .select('tipo')
          .eq('user_id', data.user.id)
          .maybeSingle()
          .then(({ data: perfil }) => setTipo(perfil?.tipo || null))
      }
    })
  }, [])

  const SECCOES = [
    { href: '/produtos', titulo: t('home.seccoes.mercado.titulo'), descricao: t('home.seccoes.mercado.desc') },
    { href: '/banco-servicos', titulo: t('home.seccoes.banco.titulo'), descricao: t('home.seccoes.banco.desc') },
    { href: '/biblioteca', titulo: t('home.seccoes.biblioteca.titulo'), descricao: t('home.seccoes.biblioteca.desc') },
    { href: '/cadeia-circular', titulo: t('home.seccoes.roteiro.titulo'), descricao: t('home.seccoes.roteiro.desc') },
    { href: '/ajudadas', titulo: t('home.seccoes.jeira.titulo'), descricao: t('home.seccoes.jeira.desc') },
    { href: '/forum', titulo: t('home.forum.titulo'), descricao: t('home.forum.desc') },
  ]

  function irPara(categoria: CategoriaPesquisa) {
    const termoLimpo = termo.trim()
    const destino = categoria.suportaPesquisaUrl && termoLimpo
      ? `${categoria.href}?pesquisa=${encodeURIComponent(termoLimpo)}`
      : categoria.href
    router.push(destino)
  }

  function submeterPesquisa(e: React.FormEvent) {
    e.preventDefault()
    const encontradas = categorizarPesquisa(termo)
    if (encontradas.length === 1) {
      irPara(encontradas[0])
      return
    }
    setOpcoes(encontradas)
  }

  return (
    <>
      <section className="hero">
        <h1>{t('home.hero.titulo')}</h1>
        <p>{t('home.hero.texto')}</p>
        <div
          className="cta-group"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: '1rem',
            width: '100vw',
            marginLeft: 'calc(50% - 50vw)',
            marginRight: 'calc(50% - 50vw)',
            padding: '0 1rem',
            boxSizing: 'border-box',
          }}
        >
          {autenticado === false && (
            <a
              className="btn btn-primary"
              href="/registo"
              style={{ width: 'calc((100% + 1rem) / 2)', textAlign: 'center' }}
            >
              {t('home.hero.criarConta')}
            </a>
          )}
          {(autenticado === false || tipo === 'consumidor') && (
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'nowrap', width: '100%' }}>
              <a
                className="btn btn-secondary"
                href={autenticado ? '/perfil/editar?tipo=produtor' : '/produtor/registo'}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}
              >
                <span>
                  {t('home.hero.venderAquiLinha1')}
                  <br />
                  {t('home.hero.venderAquiLinha2')}
                </span>
              </a>
              <a
                className="btn btn-secondary"
                href={autenticado ? '/perfil/editar?tipo=negocio' : '/negocio/registo'}
                style={{ color: 'var(--terra)', borderColor: 'var(--terra)', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}
              >
                {t('home.hero.tenhoNegocio')}
              </a>
            </div>
          )}
        </div>
      </section>

      <section className="pesquisa-geral">
        <h2>{t('home.pesquisa.titulo')}</h2>
        <form onSubmit={submeterPesquisa}>
          <input
            type="text"
            value={termo}
            onChange={(e) => {
              setTermo(e.target.value)
              setOpcoes(null)
            }}
            placeholder={t('home.pesquisa.placeholder')}
          />
          <button type="submit" className="btn btn-primary">{t('home.pesquisa.botao')}</button>
        </form>

        {opcoes && opcoes.length === 0 && (
          <p className="form-mensagem" style={{ marginTop: '1rem' }}>{t('home.pesquisa.semResultado')}</p>
        )}

        {opcoes && opcoes.length > 1 && (
          <div style={{ marginTop: '1rem' }}>
            <p style={{ margin: '0 0 0.75rem' }}>{t('home.pesquisa.escolheOnde')}</p>
            <div className="botoes-acao-grupo" style={{ justifyContent: 'center', margin: '0 auto' }}>
              {opcoes.map((categoria) => (
                <button key={categoria.valor} type="button" className="btn btn-secondary" onClick={() => irPara(categoria)}>
                  {categoria.nome}
                </button>
              ))}
            </div>
          </div>
        )}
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
        <h2>{t('home.inicio.titulo')}</h2>
        <p>{t('home.inicio.texto')}</p>
        <a href="/sobre" className="btn btn-secondary">{t('home.saberMais')}</a>
      </section>
    </>
  )
}
