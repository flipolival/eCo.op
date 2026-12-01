'use client'

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { ativarPushNotifications, base64UrlParaUint8Array, subscricaoUsaChave } from '@/lib/pushHelpers'

/**
 * Regista o service worker (public/sw.js) assim que a app carrega no
 * browser. Necessário para a app ser instalável como PWA e para o
 * Bubblewrap conseguir empacotá-la como TWA para a Play Store.
 *
 * Nota importante: já não pedimos a permissão de notificações aqui
 * sozinhos. O Chrome trata pedidos de permissão feitos sem um clique
 * direto da pessoa como "potencialmente abusivos" e pode mostrar um
 * aviso de spam — por isso esse pedido passou a acontecer só a partir
 * de um botão que a pessoa toca mesmo (ver AvisoAtivarPush.tsx).
 * Aqui só tentamos, silenciosamente, voltar a subscrever se a
 * permissão já estava concedida mas a subscrição se perdeu por algum
 * motivo (isso não mostra nenhum diálogo novo, por isso é seguro).
 */
export default function RegistoServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

    async function autoCurarSubscricao() {
      if (!('Notification' in window) || Notification.permission !== 'granted') return

      const registo = await navigator.serviceWorker.ready
      const subscricaoAtual = await registo.pushManager.getSubscription()
      // Só salta se a subscrição existente foi criada com a chave VAPID atual.
      // Se foi criada com outra chave (antiga), é recriada (a permissão já está concedida).
      const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim().replace(/^["']|["']$/g, '')
      if (subscricaoAtual && vapid) {
        try {
          if (subscricaoUsaChave(subscricaoAtual, base64UrlParaUint8Array(vapid))) return
        } catch {
          return
        }
      } else if (subscricaoAtual) {
        return
      }

      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      ativarPushNotifications(userData.user.id).catch(() => {
        // Falha silenciosa: a pessoa pode ativar manualmente mais tarde
        // em /perfil/notificacoes-preferencias.
      })
    }

    navigator.serviceWorker.register('/sw.js').then(autoCurarSubscricao).catch(() => {
      // Falha silenciosa: a app continua a funcionar normalmente sem SW,
      // só perde a instalabilidade/casco em cache.
    })

    const supabase = createClient()
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') autoCurarSubscricao()
    })

    return () => {
      subscription.subscription.unsubscribe()
    }
  }, [])

  return null
}
