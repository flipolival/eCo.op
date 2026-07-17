'use client'

import { useEffect } from 'react'

/**
 * Regista o service worker (public/sw.js) assim que a app carrega no
 * browser. Necessário para a app ser instalável como PWA e para o
 * Bubblewrap conseguir empacotá-la como TWA para a Play Store.
 */
export default function RegistoServiceWorker() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Falha silenciosa: a app continua a funcionar normalmente sem SW,
      // só perde a instalabilidade/casco em cache.
    })
  }, [])

  return null
}
