'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { base64UrlParaUint8Array } from '@/lib/pushHelpers'

export default function BotaoNotificacoesPush() {
  const [suportado, setSuportado] = useState(true)
  const [subscrito, setSubscrito] = useState(false)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function verificar() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setSuportado(false)
        return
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
        setErro('Precisas de ter sessão iniciada.')
        return
      }

      const permissao = await Notification.requestPermission()
      if (permissao !== 'granted') {
        setErro('Permissão de notificações recusada — ativa-a nas definições do browser/telemóvel para continuar.')
        return
      }

      const vapidPublica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidPublica) {
        setErro('As notificações push ainda não estão configuradas neste servidor.')
        return
      }

      const registo = await navigator.serviceWorker.ready
      const subscricao = await registo.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlParaUint8Array(vapidPublica) as BufferSource,
      })

      const { data: sessao } = await supabase.auth.getSession()
      const accessToken = sessao.session?.access_token
      if (!accessToken) {
        setErro('Sessão inválida, tenta iniciar sessão outra vez.')
        return
      }

      const resposta = await fetch('/api/push-subscricao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userData.user.id,
          accessToken,
          subscription: subscricao.toJSON(),
        }),
      })

      if (!resposta.ok) {
        setErro('Não foi possível guardar a subscrição no servidor.')
        return
      }

      await supabase
        .from('preferencias_notificacoes')
        .upsert({ user_id: userData.user.id, push_ativado: true }, { onConflict: 'user_id' })

      setSubscrito(true)
    } catch (e: any) {
      setErro('Não foi possível ativar as notificações: ' + (e?.message || 'erro desconhecido'))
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
    } catch (e: any) {
      setErro('Não foi possível desativar: ' + (e?.message || 'erro desconhecido'))
    } finally {
      setAProcessar(false)
    }
  }

  if (!suportado) {
    return (
      <p style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
        O teu browser/dispositivo não suporta notificações push.
      </p>
    )
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={subscrito ? desativar : ativar}
        disabled={aProcessar}
      >
        {aProcessar ? 'A processar...' : subscrito ? 'Desativar notificações push neste dispositivo' : 'Ativar notificações push neste dispositivo'}
      </button>
      {erro && <p className="form-mensagem form-mensagem--erro" style={{ marginTop: '0.5rem' }}>{erro}</p>}
    </div>
  )
}
