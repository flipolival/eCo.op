'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Notificacao } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { formatarDataHora } from '@/lib/formatarData'

export default function NotificacoesPage() {
  const { t, idioma } = useLocale()
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }

      const { data } = await supabase
        .from('notificacoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setNotificacoes((data as unknown as Notificacao[]) || [])
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function marcarComoLida(notificacao: Notificacao) {
    const supabase = createClient()
    if (!notificacao.lida) {
      await supabase.from('notificacoes').update({ lida: true }).eq('id', notificacao.id)
      setNotificacoes((prev) =>
        prev.map((n) => (n.id === notificacao.id ? { ...n, lida: true } : n))
      )
    }
    if (notificacao.link) {
      router.push(notificacao.link)
    }
  }

  async function marcarTodasComoLidas() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) return

    await supabase
      .from('notificacoes')
      .update({ lida: true })
      .eq('user_id', userData.user.id)
      .eq('lida', false)

    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })))
  }

  async function eliminarNotificacao(id: string) {
    const supabase = createClient()
    await supabase.from('notificacoes').delete().eq('id', id)
    setNotificacoes((prev) => prev.filter((n) => n.id !== id))
  }

  if (loading) return <p>{t('notl.aCarregar')}</p>

  const naoLidas = notificacoes.filter((n) => !n.lida).length

  return (
    <section className="form-page" style={{ maxWidth: '650px' }}>
      <div className="forum-header">
        <h1>{t('notl.titulo')}</h1>
        {naoLidas > 0 && (
          <button className="btn btn-secondary" onClick={marcarTodasComoLidas}>
            {t('notl.marcarTodasLidas')}
          </button>
        )}
      </div>

      {notificacoes.length === 0 && (
        <p className="empty-state">{t('notl.aindaNaoTens')}</p>
      )}

      <ul className="forum-lista-topicos">
        {notificacoes.map((n) => (
          <li key={n.id}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                padding: '1rem 0',
                gap: '1rem',
                background: n.lida ? 'transparent' : 'var(--creme-escuro)',
              }}
            >
              <div style={{ cursor: n.link ? 'pointer' : 'default', flex: 1 }} onClick={() => marcarComoLida(n)}>
                <p style={{ margin: 0, fontWeight: n.lida ? 'normal' : 600 }}>{n.titulo}</p>
                {n.mensagem && (
                  <p style={{ margin: '0.3rem 0 0', color: 'var(--texto-suave)', fontSize: '0.9rem' }}>
                    {n.mensagem}
                  </p>
                )}
                <p style={{ margin: '0.3rem 0 0', color: 'var(--texto-suave)', fontSize: '0.75rem' }}>
                  {formatarDataHora(n.criado_em, idioma)}
                </p>
              </div>
              <button
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                onClick={() => eliminarNotificacao(n.id)}
              >
                {t('notl.eliminar')}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
