'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { ativarPushNotifications } from '@/lib/pushHelpers'

export default function BotaoNotificacoesPush() {
  const [suportado, setSuportado] = useState(true)
  const [subscrito, setSubscrito] = useState(false)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')
  const [permissao, setPermissao] = useState<NotificationPermission | null>(null)
  const [resultadoTeste, setResultadoTeste] = useState('')
  const [aTestar, setATestar] = useState(false)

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
        setErro('Precisas de ter sessão iniciada.')
        return
      }

      const resultado = await ativarPushNotifications(userData.user.id)
      if ('Notification' in window) setPermissao(Notification.permission)
      if (!resultado.ok) {
        setErro(resultado.motivo)
        return
      }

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

  async function testar() {
    setATestar(true)
    setResultadoTeste('')
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setResultadoTeste('Precisas de ter sessão iniciada.')
      setATestar(false)
      return
    }

    try {
      const resposta = await fetch('/api/enviar-push-notificacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userData.user.id,
          titulo: 'Notificação de teste',
          mensagem: 'Se estás a ver isto no teu telemóvel, o push está a funcionar!',
          link: '/',
        }),
      })
      const dados = await resposta.json()
      if (dados.enviado) {
        setResultadoTeste('O servidor enviou o push com sucesso. Se não chegou ao telemóvel em alguns segundos, o problema está na entrega pelo Android/Chrome, não no servidor.')
      } else {
        setResultadoTeste('O servidor NÃO enviou: ' + (dados.motivo || 'razão desconhecida') + '. O problema está do lado do servidor/subscrição.')
      }
    } catch (e: any) {
      setResultadoTeste('Erro ao contactar o servidor: ' + (e?.message || 'desconhecido'))
    } finally {
      setATestar(false)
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
      <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', margin: '0 0 0.5rem' }}>
        Estado da permissão neste dispositivo: <strong>{permissao === 'granted' ? 'concedida' : permissao === 'denied' ? 'recusada' : permissao === 'default' ? 'ainda não pedida' : 'desconhecido'}</strong>
      </p>

      {permissao === 'denied' && (
        <p className="form-mensagem form-mensagem--erro" style={{ marginBottom: '0.5rem' }}>
          O browser/Android já tem isto marcado como <strong>recusado</strong> — por segurança, nenhum site
          consegue voltar a perguntar sozinho depois disso. Tens de ativar manualmente: no Android, vai a
          Definições → Apps → eCo.op → Notificações (ou, se estiveres no Chrome normal em vez da app instalada,
          toca no ⓘ ou 🔒 junto ao endereço → Permissões do site → Notificações → Permitir), e depois volta
          aqui e clica no botão abaixo outra vez.
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary"
        onClick={subscrito ? desativar : ativar}
        disabled={aProcessar}
      >
        {aProcessar ? 'A processar...' : subscrito ? 'Desativar notificações push neste dispositivo' : 'Ativar notificações push neste dispositivo'}
      </button>
      {erro && <p className="form-mensagem form-mensagem--erro" style={{ marginTop: '0.5rem' }}>{erro}</p>}

      {subscrito && (
        <div style={{ marginTop: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={testar} disabled={aTestar}>
            {aTestar ? 'A enviar teste...' : 'Enviar notificação de teste'}
          </button>
          {resultadoTeste && (
            <p className="form-mensagem" style={{ marginTop: '0.5rem' }}>{resultadoTeste}</p>
          )}
        </div>
      )}
    </div>
  )
}
