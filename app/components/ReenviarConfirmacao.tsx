'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'

type Props = {
  email: string
  redirectPath: string
}

// Mostra um botão para reenviar o email de confirmação, usado quando o
// login falha porque a conta ainda não foi confirmada.
export default function ReenviarConfirmacao({ email, redirectPath }: Props) {
  const [estado, setEstado] = useState<'inicial' | 'a_enviar' | 'enviado' | 'erro'>('inicial')

  async function reenviar() {
    if (!email) return
    setEstado('a_enviar')

    const supabase = createClient()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${redirectPath}`,
      },
    })

    setEstado(error ? 'erro' : 'enviado')
  }

  if (estado === 'enviado') {
    return <p className="form-mensagem">Email de confirmação reenviado. Verifica a tua caixa de entrada (e o spam).</p>
  }

  return (
    <div style={{ marginTop: '0.5rem' }}>
      <button type="button" className="btn btn-secondary" onClick={reenviar} disabled={estado === 'a_enviar'}>
        {estado === 'a_enviar' ? 'A reenviar...' : 'Reenviar email de confirmação'}
      </button>
      {estado === 'erro' && (
        <p className="form-mensagem form-mensagem--erro">Não foi possível reenviar o email. Tenta novamente.</p>
      )}
    </div>
  )
}
