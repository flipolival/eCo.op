'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { IconeEnvelope } from './Icones'

/**
 * Ícone de mensagens diretas no cabeçalho, ao lado do sino das notificações.
 * Mostra o número de mensagens diretas por ler.
 */
export default function MensagensCabecalho({ ativo = false }: { ativo?: boolean }) {
  const { t } = useLocale()
  const [naoLidas, setNaoLidas] = useState(0)

  useEffect(() => {
    const supabase = createClient()
    let cancelado = false

    async function carregar() {
      const { data } = await supabase.auth.getUser()
      if (!data.user) {
        if (!cancelado) setNaoLidas(0)
        return
      }
      const { count } = await supabase
        .from('mensagens')
        .select('id', { count: 'exact', head: true })
        .eq('destinatario_id', data.user.id)
        .eq('lida', false)
      if (!cancelado) setNaoLidas(count ?? 0)
    }

    carregar()
    const intervalo = setInterval(carregar, 30000)
    window.addEventListener('focus', carregar)

    return () => {
      cancelado = true
      clearInterval(intervalo)
      window.removeEventListener('focus', carregar)
    }
  }, [])

  return (
    <Link
      href="/mensagens"
      aria-current={ativo ? 'page' : undefined}
      aria-label={t('nav.mensagens')}
      title={t('nav.mensagens')}
      style={{ position: 'relative' }}
    >
      <IconeEnvelope />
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
    </Link>
  )
}
