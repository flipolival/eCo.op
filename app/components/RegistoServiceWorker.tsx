'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { ativarPushNotifications } from '@/lib/pushHelpers'

/**
 * Regista o service worker (public/sw.js) assim que a app carrega no
 * browser. Necessário para a app ser instalável como PWA e para o
 * Bubblewrap conseguir empacotá-la como TWA para a Play Store.
 *
 * Também tenta ativar as notificações push automaticamente, uma única
 * vez por dispositivo — só quando a permissão ainda não foi pedida
 * ('default'), para nunca voltar a incomodar quem já recusou, e só se
 * a pessoa já tiver sessão iniciada (sem sessão não há para onde
 * enviar as notificações).
 */
export default function RegistoServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

    async function tentarAtivarPush() {
      if (!('Notification' in window)) return

      // Nunca voltamos a perguntar sozinhos se já foi recusado — só o
      // próprio utilizador pode mudar isso nas definições do dispositivo.
      if (Notification.permission === 'denied') return

      if (Notification.permission === 'granted') {
        // Já há permissão — só vale a pena continuar se ainda não
        // existir uma subscrição real guardada (ex: falhou antes por
        // causa de uma chave VAPID mal configurada nessa altura).
        const registo = await navigator.serviceWorker.ready
        const subscricaoAtual = await registo.pushManager.getSubscription()
        if (subscricaoAtual) return
      }

      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      ativarPushNotifications(userData.user.id).catch(() => {
        // Falha silenciosa: a pessoa pode ativar manualmente mais tarde
        // em /perfil/notificacoes-preferencias.
      })
    }

    navigator.serviceWorker.register('/sw.js').then(tentarAtivarPush).catch(() => {
      // Falha silenciosa: a app continua a funcionar normalmente sem SW,
      // só perde a instalabilidade/casco em cache.
    })

    const supabase = createClient()
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') tentarAtivarPush()
    })

    return () => {
      subscription.subscription.unsubscribe()
    }
  }, [])

  return null
}
