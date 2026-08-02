'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import SeletorIdioma from './SeletorIdioma'
import SinoNotificacoes from './SinoNotificacoes'
import {
  IconeCarrinho,
  IconeRelogio,
  IconeCaixa,
  IconeReciclagem,
  IconeConversa,
  IconeEnvelope,
  IconeSino,
  IconePessoa,
  IconeFerramentas,
  IconeJeira,
} from './Icones'

export default function NavMenu() {
  const { t } = useLocale()
  const [autenticado, setAutenticado] = useState<boolean | null>(null)
  const [ehProdutor, setEhProdutor] = useState(false)
  const [ehAdmin, setEhAdmin] = useState(false)
  const [mercadoAberto, setMercadoAberto] = useState(false)
  const [menuMobileAberto, setMenuMobileAberto] = useState(false)
  const [ehMobile, setEhMobile] = useState(false)
  const [seccoes, setSeccoes] = useState({ mercado: true, banco_servicos: true, biblioteca: true, cadeia_circular: true, forum: true, mensagens: true, notificacoes: true })
  const menuRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  function ativo(href: string) {
    return pathname === href || (href !== '/' && pathname?.startsWith(href))
  }

  // Decide em JavaScript se mostra a versão desktop ou mobile do bloco
  // "Perfil + Notificações" — evita por completo o jogo de especificidade
  // de CSS (!important vs !important) que estava a causar duplicados.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 700px)')
    setEhMobile(mq.matches)
    function handleChange(e: MediaQueryListEvent) {
      setEhMobile(e.matches)
    }
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    const supabase = createClient()

    async function verificarProdutor(userId: string) {
      const { data: produtor } = await supabase
        .from('produtores')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()
      setEhProdutor(!!produtor)
    }

    async function verificarAdmin(userId: string) {
      const { data: perfil } = await supabase
        .from('perfis')
        .select('eh_admin')
        .eq('user_id', userId)
        .maybeSingle()
      setEhAdmin(!!perfil?.eh_admin)
    }

    async function carregarSeccoes(userId: string) {
      const { data } = await supabase
        .from('preferencias_secoes')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()

      if (data) {
        setSeccoes({
          mercado: data.mercado ?? true,
          banco_servicos: data.banco_servicos ?? true,
          biblioteca: data.biblioteca ?? true,
          cadeia_circular: data.cadeia_circular ?? true,
          forum: data.forum ?? true,
          mensagens: data.mensagens ?? true,
          notificacoes: data.notificacoes ?? true,
        })
      } else {
        setSeccoes({ mercado: true, banco_servicos: true, biblioteca: true, cadeia_circular: true, forum: true, mensagens: true, notificacoes: true })
      }
    }

    supabase.auth.getUser().then(({ data }) => {
      setAutenticado(!!data.user)
      if (data.user) {
        verificarProdutor(data.user.id)
        verificarAdmin(data.user.id)
        carregarSeccoes(data.user.id)
      }
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticado(!!session?.user)
      if (session?.user) {
        verificarProdutor(session.user.id)
        verificarAdmin(session.user.id)
        carregarSeccoes(session.user.id)
      } else {
        setEhProdutor(false)
        setEhAdmin(false)
      }
    })

    function handlePreferenciasAtualizadas() {
      supabase.auth.getUser().then(({ data }) => {
        if (data.user) carregarSeccoes(data.user.id)
      })
    }
    window.addEventListener('preferencias-seccoes-atualizadas', handlePreferenciasAtualizadas)

    function handleClickFora(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMercadoAberto(false)
      }
    }
    document.addEventListener('mousedown', handleClickFora)

    function handleTeclaEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMercadoAberto(false)
        setMenuMobileAberto(false)
      }
    }
    document.addEventListener('keydown', handleTeclaEsc)

    return () => {
      subscription.subscription.unsubscribe()
      document.removeEventListener('mousedown', handleClickFora)
      document.removeEventListener('keydown', handleTeclaEsc)
      window.removeEventListener('preferencias-seccoes-atualizadas', handlePreferenciasAtualizadas)
    }
  }, [])

  useEffect(() => {
    setMenuMobileAberto(false)
  }, [pathname])

  const estiloBotaoNav = (cor: string): React.CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    padding: '0.45rem 0.65rem',
    borderRadius: '999px',
    background: cor,
    color: 'var(--texto)',
    textDecoration: 'none',
    font: 'inherit',
    fontSize: '0.85rem',
    fontWeight: 500,
    border: 'none',
    cursor: 'pointer',
    marginLeft: 0,
    whiteSpace: 'nowrap',
  })

  const COR_MERCADO = 'rgba(184, 134, 11, 0.2)'
  const COR_GRUPO_TROCAS = 'rgba(74, 93, 58, 0.14)'
  const COR_FORUM = 'rgba(47, 107, 122, 0.15)'
  const COR_MENSAGENS = 'rgba(250, 250, 248, 0.92)'
  const COR_PERFIL = 'rgba(107, 58, 93, 0.3)'

  return (
    <>
    <div className="nav-icones-mobile">
      {seccoes.mercado && <a href="/produtos" aria-label={t('nav.mercado')} title={t('nav.mercado')}><IconeCarrinho /></a>}
      {seccoes.banco_servicos && <a href="/banco-servicos" aria-label={t('nav.bancoServicos')} title={t('nav.bancoServicos')}><IconeRelogio /></a>}
      {seccoes.biblioteca && <a href="/biblioteca" aria-label={t('nav.biblioteca')} title={t('nav.biblioteca')}><IconeCaixa /></a>}
      {seccoes.cadeia_circular && <a href="/cadeia-circular" aria-label={t('nav.roteiro')} title={t('nav.roteiro')}><IconeReciclagem /></a>}
      <a href="/jeira" aria-label={t('nav.jeira')} title={t('nav.jeira')}><IconeJeira /></a>
      {seccoes.forum && <a href="/forum" aria-label={t('nav.forum')} title={t('nav.forum')}><IconeConversa /></a>}
      {seccoes.mensagens && autenticado && <a href="/mensagens" aria-label={t('nav.mensagens')} title={t('nav.mensagens')}><IconeEnvelope /></a>}
      {seccoes.notificacoes && (autenticado ? (
        <SinoNotificacoes />
      ) : (
        <a href="/login" aria-label={t('nav.entrar')} title={t('nav.entrar')}><IconeSino /></a>
      ))}
    </div>
    <button
      className="nav-hamburguer"
      onClick={() => setMenuMobileAberto((v) => !v)}
      aria-expanded={menuMobileAberto}
      aria-label={t('nav.abrirMenu')}
    >
      {menuMobileAberto ? '✕' : '☰'}
    </button>
    {menuMobileAberto && (
      <div className="nav-backdrop-mobile" onClick={() => setMenuMobileAberto(false)} />
    )}
    <nav
      className={menuMobileAberto ? 'aberto' : ''}
      style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', height: '100%', width: '100%' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center', flex: 1 }}>
      {seccoes.mercado && (
      <div ref={menuRef} style={{ position: 'relative', display: 'inline-block' }}>
        <button
          onClick={() => setMercadoAberto(!mercadoAberto)}
          aria-expanded={mercadoAberto}
          aria-haspopup="true"
          style={estiloBotaoNav(COR_MERCADO)}
        >
          <IconeCarrinho /> {t('nav.mercado')} ▾
        </button>

        {mercadoAberto && (
          <div className="nav-dropdown-menu">
            <a href="/produtos" onClick={() => setMercadoAberto(false)}>
              {t('nav.verProdutos')}
            </a>
            {autenticado && ehProdutor && (
              <a href="/produtor/encomendas" onClick={() => setMercadoAberto(false)}>
                {t('nav.encomendasRecebidas')}
              </a>
            )}
            {autenticado && (
              <a href="/minhas-encomendas" onClick={() => setMercadoAberto(false)}>
                {t('nav.minhasEncomendas')}
              </a>
            )}
            {autenticado && ehProdutor && (
              <a href="/produtor/dashboard" onClick={() => setMercadoAberto(false)}>
                {t('nav.meusProdutos')}
              </a>
            )}
            {!ehProdutor && (
              <a href="/produtor/registo" onClick={() => setMercadoAberto(false)}>
                {t('nav.souProdutor')}
              </a>
            )}
          </div>
        )}
      </div>
      )}

      {seccoes.banco_servicos && (
        <a href="/banco-servicos" aria-current={ativo('/banco-servicos') ? 'page' : undefined} style={estiloBotaoNav(COR_GRUPO_TROCAS)}><IconeRelogio /> {t('nav.bancoServicos')}</a>
      )}
      {seccoes.biblioteca && (
        <a href="/biblioteca" aria-current={ativo('/biblioteca') ? 'page' : undefined} style={estiloBotaoNav(COR_GRUPO_TROCAS)}><IconeCaixa /> {t('nav.biblioteca')}</a>
      )}
      {seccoes.cadeia_circular && (
        <a href="/cadeia-circular" aria-current={ativo('/cadeia-circular') ? 'page' : undefined} style={estiloBotaoNav(COR_GRUPO_TROCAS)}><IconeReciclagem /> {t('nav.roteiro')}</a>
      )}
      <a href="/jeira" aria-current={ativo('/jeira') ? 'page' : undefined} style={estiloBotaoNav(COR_GRUPO_TROCAS)}><IconeJeira /> {t('nav.jeira')}</a>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
        {autenticado && !ehMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            {!ehProdutor && (
              <a href="/produtor/registo" style={estiloBotaoNav(COR_MERCADO)}>{t('nav.souProdutor')}</a>
            )}
            <a href="/perfil" aria-current={ativo('/perfil') ? 'page' : undefined} style={estiloBotaoNav(COR_PERFIL)}><IconePessoa /> {t('nav.meuPerfil')}</a>
            {ehAdmin && (
              <a href="/admin/cooperativas" aria-current={ativo('/admin/cooperativas') ? 'page' : undefined} style={estiloBotaoNav(COR_PERFIL)}><IconeFerramentas /> {t('nav.admin')}</a>
            )}
            <SinoNotificacoes />
          </div>
        )}
        {autenticado && ehMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            {!ehProdutor && (
              <a href="/produtor/registo" style={estiloBotaoNav(COR_MERCADO)}>{t('nav.souProdutor')}</a>
            )}
            <a href="/perfil" aria-current={ativo('/perfil') ? 'page' : undefined} style={estiloBotaoNav(COR_PERFIL)}><IconePessoa /> {t('nav.meuPerfil')}</a>
            {ehAdmin && (
              <a href="/admin/cooperativas" aria-current={ativo('/admin/cooperativas') ? 'page' : undefined} style={estiloBotaoNav(COR_PERFIL)}><IconeFerramentas /> {t('nav.admin')}</a>
            )}
          </div>
        )}

        {autenticado ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <a href="/forum" aria-current={ativo('/forum') ? 'page' : undefined} style={estiloBotaoNav(COR_FORUM)}><IconeConversa /> {t('nav.forum')}</a>
            <a href="/mensagens" aria-current={ativo('/mensagens') ? 'page' : undefined} style={estiloBotaoNav(COR_MENSAGENS)}><IconeEnvelope /> {t('nav.mensagens')}</a>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
            <a href="/login" style={estiloBotaoNav(COR_PERFIL)}>{t('nav.entrar')}</a>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <a href="/forum" aria-current={ativo('/forum') ? 'page' : undefined} style={estiloBotaoNav(COR_FORUM)}><IconeConversa /> {t('nav.forum')}</a>
              <a href="/registo" style={estiloBotaoNav(COR_MERCADO)}>{t('nav.criarConta')}</a>
            </div>
          </div>
        )}

        {autenticado && ehMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%' }}>
            <SinoNotificacoes variante="botao" />
          </div>
        )}

        {ehMobile && (
          <div style={{ display: 'flex', width: '100%', justifyContent: 'flex-start', marginTop: '0.5rem' }}>
            <SeletorIdioma />
          </div>
        )}
      </div>
    </nav>

    <div className="bottom-nav">
      <a href="/produtos" aria-current={ativo('/produtos') ? 'page' : undefined}><span><IconeCarrinho /></span>{t('bottomnav.mercado')}</a>
      <a href="/banco-servicos" aria-current={ativo('/banco-servicos') ? 'page' : undefined}><span><IconeRelogio /></span>{t('bottomnav.servicos')}</a>
      <a href="/biblioteca" aria-current={ativo('/biblioteca') ? 'page' : undefined}><span><IconeCaixa /></span>{t('bottomnav.coisas')}</a>
      <a href="/forum" aria-current={ativo('/forum') ? 'page' : undefined}><span><IconeConversa /></span>{t('bottomnav.forum')}</a>
      <a href={autenticado ? '/perfil' : '/login'} aria-current={ativo('/perfil') ? 'page' : undefined}><span><IconePessoa /></span>{t('bottomnav.perfil')}</a>
    </div>
    </>
  )
}
