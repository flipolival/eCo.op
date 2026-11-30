'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { mensagemDeErro } from '@/lib/erros'
import { createClient } from '@/lib/supabase'
import { ativarPushNotifications } from '@/lib/pushHelpers'

export default function BotaoNotificacoesPush() {
  const { t } = useLocale()
  const [suportado, setSuportado] = useState(true)
  const [subscrito, setSubscrito] = useState(false)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')
  const [permissao, setPermissao] = useState<NotificationPermission | null>(null)

  useEffect(() => {
    async function verificar() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setSuportado(false)
        return
      }
      if ('Notification' in window) {
        setPermissao(Notification.permission)
      }
      const registo = await navigator.serviceWorker.ready
      const subscricaoAtual = await registo.pushManager.getSubscription()
      setSubscrito(!!subscricaoAtual)
    }
    verificar()
  }, [])

  async function ativar() {
    setErro('')
    setAProcessar(true)
    const supabase = createClient()

    try {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setErro(t('push.precisasSessao'))
        return
      }

      const resultado = await ativarPushNotifications(userData.user.id)
      if ('Notification' in window) setPermissao(Notification.permission)
      if (!resultado.ok) {
        setErro(resultado.motivo)
        return
      }

      setSubscrito(true)
    } catch (e) {
      setErro(t('push.erroAtivar') + ' ' + mensagemDeErro(e, t('erro.desconhecido')))
    } finally {
      setAProcessar(false)
    }
  }

  async function desativar() {
    setErro('')
    setAProcessar(true)
    const supabase = createClient()

    try {
      const { data: userData } = await supabase.auth.getUser()
      const registo = await navigator.serviceWorker.ready
      const subscricaoAtual = await registo.pushManager.getSubscription()

      if (subscricaoAtual) {
        const endpoint = subscricaoAtual.endpoint
        await subscricaoAtual.unsubscribe()

        if (userData.user) {
          const { data: sessao } = await supabase.auth.getSession()
          const accessToken = sessao.session?.access_token
          if (accessToken) {
            await fetch('/api/push-subscricao', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: userData.user.id, accessToken, endpoint }),
            })
          }
        }
      }

      if (userData.user) {
        await supabase
          .from('preferencias_notificacoes')
          .upsert({ user_id: userData.user.id, push_ativado: false }, { onConflict: 'user_id' })
      }

      setSubscrito(false)
    } catch (e) {
      setErro(t('push.erroDesativar') + ' ' + mensagemDeErro(e, t('erro.desconhecido')))
    } finally {
      setAProcessar(false)
    }
  }

  if (!suportado) {
    return (
      <p style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
        {t('push.naoSuporta')}
      </p>
    )
  }

  return (
    <div>
      <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', margin: '0 0 0.5rem' }}>
        {t('push.estadoPermissao')} <strong>{permissao === 'granted' ? t('push.concedida') : permissao === 'denied' ? t('push.recusada') : permissao === 'default' ? t('push.naoPedida') : t('push.desconhecido')}</strong>
      </p>

      {permissao === 'denied' && (
        <p className="form-mensagem form-mensagem--erro" style={{ marginBottom: '0.5rem' }}>
          {t('push.recusadoAjuda')}
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary"
        onClick={subscrito ? desativar : ativar}
        disabled={aProcessar}
      >
        {aProcessar ? t('admincoop.aProcessar') : subscrito ? t('push.desativarBtn') : t('push.ativarBtn')}
      </button>
      {erro && <p className="form-mensagem form-mensagem--erro" style={{ marginTop: '0.5rem' }}>{erro}</p>}
    </div>
  )
}
