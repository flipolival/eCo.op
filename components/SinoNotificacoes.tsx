'use client'

import { useEffect, useState, useRef } from 'react'
import { useLocale } from '@/lib/i18n'
import { IconeSino } from './Icones'
import { createClient } from '@/lib/supabase'
import type { Notificacao } from '@/lib/supabase'

export default function SinoNotificacoes({ variante = 'compacto' }: { variante?: 'compacto' | 'botao' } = {}) {
  const { t } = useLocale()
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [aberto, setAberto] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  async function carregar(uid: string) {
    const supabase = createClient()
    const { data } = await supabase
      .from('notificacoes')
      .select('*')
      .eq('user_id', uid)
      .order('criado_em', { ascending: false })
      .limit(20)

    setNotificacoes((data as unknown as Notificacao[]) || [])
  }

  useEffect(() => {
    const supabase = createClient()

    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserId(data.user.id)
        carregar(data.user.id)
      }
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id)
        carregar(session.user.id)
      } else {
        setUserId(null)
        setNotificacoes([])
      }
    })

    // Verifica novas notificações periodicamente
    const intervalo = setInterval(() => {
      if (userId) carregar(userId)
    }, 30000)

    function handleClickFora(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAberto(false)
      }
    }
    document.addEventListener('mousedown', handleClickFora)

    return () => {
      subscription.subscription.unsubscribe()
      clearInterval(intervalo)
      document.removeEventListener('mousedown', handleClickFora)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!userId) return null

  const naoLidas = notificacoes.filter((n) => !n.lida).length

  async function marcarComoLida(notificacao: Notificacao) {
    if (!notificacao.lida) {
      const supabase = createClient()
      await supabase.from('notificacoes').update({ lida: true }).eq('id', notificacao.id)
      setNotificacoes((prev) =>
        prev.map((n) => (n.id === notificacao.id ? { ...n, lida: true } : n))
      )
    }
    if (notificacao.link) {
      window.location.assign(notificacao.link)
    }
  }

  async function marcarTodasComoLidas() {
    if (!userId) return
    const supabase = createClient()
    await supabase.from('notificacoes').update({ lida: true }).eq('user_id', userId).eq('lida', false)
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })))
  }

  return (
    <div
      ref={menuRef}
      className={variante === 'botao' ? 'sino-botao-wrapper' : undefined}
      style={{ position: 'relative', display: 'inline-block', width: variante === 'botao' ? '100%' : undefined }}
    >
      {variante === 'botao' ? (
        <button
          onClick={() => setAberto(!aberto)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            width: '100%',
            padding: '0.45rem 0.9rem',
            borderRadius: '999px',
            background: 'rgba(77, 95, 79, 0.12)',
            color: 'var(--texto)',
            border: 'none',
            cursor: 'pointer',
            fontSize: '0.92rem',
            fontWeight: 500,
            font: 'inherit',
          }}
          aria-label={t('sino.titulo')}
        >
          <IconeSino /> {t('sino.titulo')}
          {naoLidas > 0 && (
            <span
              style={{
                background: '#614051',
                color: 'white',
                borderRadius: '999px',
                fontSize: '0.7rem',
                padding: '0.1rem 0.45rem',
                lineHeight: 1.4,
              }}
            >
              {naoLidas > 9 ? '9+' : naoLidas}
            </span>
          )}
        </button>
      ) : (
        <button
          onClick={() => setAberto(!aberto)}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '1.1rem',
            position: 'relative',
            padding: '0.3rem 0.5rem',
          }}
          aria-label={t('sino.titulo')}
        >
          <IconeSino />
          {naoLidas > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                background: '#614051',
                color: 'white',
                borderRadius: '999px',
                fontSize: '0.65rem',
                padding: '0.1rem 0.35rem',
                lineHeight: 1,
              }}
            >
              {naoLidas > 9 ? '9+' : naoLidas}
            </span>
          )}
        </button>
      )}

      {aberto && (
        <div
          style={{
            position: 'fixed',
            top: '4rem',
            right: '1rem',
            marginTop: 0,
            width: '320px',
            maxWidth: 'calc(100vw - 2rem)',
            maxHeight: '70vh',
            overflowY: 'auto',
            background: 'white',
            border: '1px solid var(--borda)',
            borderRadius: '6px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            zIndex: 10000,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', borderBottom: '1px solid var(--borda)' }}>
            <strong style={{ fontSize: '0.9rem' }}>{t('sino.titulo')}</strong>
            {naoLidas > 0 && (
              <button
                onClick={marcarTodasComoLidas}
                style={{ background: 'none', border: 'none', color: 'var(--verde-oliva)', fontSize: '0.8rem', cursor: 'pointer' }}
              >
                {t('sino.marcarTodas')}
              </button>
            )}
          </div>

          {notificacoes.length === 0 && (
            <p style={{ padding: '1rem', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
              {t('sino.vazio')}
            </p>
          )}

          {notificacoes.map((n) => (
            <div
              key={n.id}
              onClick={() => marcarComoLida(n)}
              style={{
                padding: '0.75rem',
                borderBottom: '1px solid var(--borda)',
                cursor: n.link ? 'pointer' : 'default',
                background: n.lida ? 'transparent' : 'var(--creme-escuro)',
              }}
            >
              <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: n.lida ? 'normal' : 600 }}>{n.titulo}</p>
              {n.mensagem && (
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--texto-suave)' }}>{n.mensagem}</p>
              )}
            </div>
          ))}

          <div style={{ padding: '0.6rem', textAlign: 'center' }}>
            <a href="/notificacoes" style={{ fontSize: '0.8rem' }}>{t('sino.verTodas')}</a>
          </div>
        </div>
      )}
    </div>
  )
}
