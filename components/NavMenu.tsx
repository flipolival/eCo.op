'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import SeletorIdioma from './SeletorIdioma'
import SinoNotificacoes from './SinoNotificacoes'
import BotaoVoltar from './BotaoVoltar'
import {
  IconeCarrinho,
  IconeRelogio,
  IconeCaixa,
  IconeReciclagem,
  IconeConversa,
  IconeEnvelope,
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
  const [seccoes, setSeccoes] = useState({ mercado: true, banco_servicos: true, biblioteca: true, cadeia_circular: true, forum: true, mensagens: true, notificacoes: true })
  const menuRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()

  function ativo(href: string) {
    return pathname === href || (href !== '/' && pathname?.startsWith(href))
  }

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

  return (
    <>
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

      <nav className={menuMobileAberto ? 'aberto' : ''}>
        <BotaoVoltar />

        {seccoes.mercado && (
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setMercadoAberto(!mercadoAberto)}
              aria-expanded={mercadoAberto}
              aria-haspopup="true"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', font: 'inherit', fontSize: '0.95rem', cursor: 'pointer', color: 'var(--texto)', padding: 0, width: '100%' }}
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
          <a href="/banco-servicos" aria-current={ativo('/banco-servicos') ? 'page' : undefined}><IconeRelogio /> {t('nav.bancoServicos')}</a>
        )}
        {seccoes.biblioteca && (
          <a href="/biblioteca" aria-current={ativo('/biblioteca') ? 'page' : undefined}><IconeCaixa /> {t('nav.biblioteca')}</a>
        )}
        {seccoes.cadeia_circular && (
          <a href="/cadeia-circular" aria-current={ativo('/cadeia-circular') ? 'page' : undefined}><IconeReciclagem /> {t('nav.roteiro')}</a>
        )}
        <a href="/ajudadas" aria-current={ativo('/ajudadas') ? 'page' : undefined}><IconeJeira /> {t('nav.jeira')}</a>
        {seccoes.forum && (
          <a href="/forum" aria-current={ativo('/forum') ? 'page' : undefined}><IconeConversa /> {t('nav.forum')}</a>
        )}
        {autenticado && seccoes.mensagens && (
          <a href="/mensagens" aria-current={ativo('/mensagens') ? 'page' : undefined}><IconeEnvelope /> {t('nav.mensagens')}</a>
        )}
        {autenticado && !ehProdutor && (
          <a href="/produtor/registo">{t('nav.souProdutor')}</a>
        )}
        {autenticado && ehAdmin && (
          <a href="/admin/cooperativas" aria-current={ativo('/admin/cooperativas') ? 'page' : undefined}><IconeFerramentas /> {t('nav.admin')}</a>
        )}
        {autenticado && (
          <a href="/perfil" aria-current={ativo('/perfil') ? 'page' : undefined}><IconePessoa /> {t('nav.meuPerfil')}</a>
        )}
        {autenticado && seccoes.notificacoes && (
          <a href="/notificacoes" aria-current={ativo('/notificacoes') ? 'page' : undefined}>{t('notl.titulo')}</a>
        )}
        {!autenticado && (
          <>
            <a href="/login">{t('nav.entrar')}</a>
            <a href="/registo">{t('nav.criarConta')}</a>
          </>
        )}

        <div style={{ marginTop: '0.5rem' }}>
          <SeletorIdioma />
        </div>
      </nav>

      <div className="nav-topo-esquerda">
        {autenticado ? (
          <>
            <a href="/perfil" aria-current={ativo('/perfil') ? 'page' : undefined} aria-label={t('nav.meuPerfil')} title={t('nav.meuPerfil')}>
              <IconePessoa />
            </a>
            {seccoes.notificacoes && <SinoNotificacoes />}
          </>
        ) : (
          <a href="/login" aria-label={t('nav.entrar')} title={t('nav.entrar')}>
            <IconePessoa />
          </a>
        )}
      </div>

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
