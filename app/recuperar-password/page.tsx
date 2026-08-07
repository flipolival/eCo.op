'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function RecuperarPasswordPage() {
  const { t } = useLocale()
  const [email, setEmail] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')

    const supabase = createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/redefinir-password`,
    })

    setAEnviar(false)

    // Mostra sempre a mensagem de sucesso, mesmo que o email não exista
    // nesta plataforma — evita confirmar a terceiros que endereço está
    // registado.
    if (error && error.status && error.status >= 500) {
      setErro(t('recp.erro'))
      return
    }
    setEnviado(true)
  }

  return (
    <section className="form-page">
      <h1>{t('recp.titulo')}</h1>
      <p>{t('recp.subtitulo')}</p>

      {enviado ? (
        <p className="form-mensagem">{t('recp.enviado')}</p>
      ) : (
        <form onSubmit={handleSubmit} className="form">
          <label>
            {t('recp.email')}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? t('recp.aEnviar') : t('recp.enviarLink')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}

      <p className="aviso-legal"><a href="/login">{t('recp.voltarLogin')}</a></p>
    </section>
  )
}
