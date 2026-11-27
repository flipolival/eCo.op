'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { createClient } from '@/lib/supabase'
import { ativarPushNotifications } from '@/lib/pushHelpers'

const CHAVE_DISPENSADO = 'eco-op-push-aviso-dispensado'

/**
 * Mostra um pequeno aviso a convidar a pessoa a ativar as notificações
 * push, com um botão que ela própria toca — importante: o Chrome trata
 * pedidos de permissão feitos sem um clique direto como potencialmente
 * abusivos (chega a mostrar um aviso de "pode ser spam" à pessoa), por
 * isso este pedido tem de partir sempre de um gesto real.
 */
export default function AvisoAtivarPush() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [mostrar, setMostrar] = useState(false)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function verificar() {
      if (typeof window === 'undefined') return
      if (!('Notification' in window) || !('serviceWorker' in navigator)) return
      if (Notification.permission !== 'default') return
      if (window.localStorage.getItem(CHAVE_DISPENSADO)) return

      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      setUserId(userData.user.id)
      setMostrar(true)
    }
    verificar()
  }, [])

  async function ativar() {
    if (!userId) return
    setAProcessar(true)
    setErro('')

    const resultado = await ativarPushNotifications(userId)
    setAProcessar(false)

    if (!resultado.ok) {
      setErro(resultado.motivo)
      return
    }
    setMostrar(false)
  }

  function dispensar() {
    window.localStorage.setItem(CHAVE_DISPENSADO, '1')
    setMostrar(false)
  }

  if (!mostrar) return null

  return (
    <div className="aviso-push-banner">
      <span>{t('push.aviso')}</span>
      <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
        <button type="button" className="btn btn-primary" onClick={ativar} disabled={aProcessar}>
          {aProcessar ? t('push.aAtivar') : t('push.ativar')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={dispensar}>
          {t('push.agoraNao')}
        </button>
      </div>
      {erro && <p className="form-mensagem form-mensagem--erro" style={{ width: '100%', marginTop: '0.4rem' }}>{erro}</p>}
    </div>
  )
}
