'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

export default function NegocioPage() {
  const { t } = useLocale()
  const [email, setEmail] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')

    try {
      const resposta = await fetch('/api/interessados-negocio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || t('negocio.emConstrucao.erro'))
      } else {
        setEnviado(true)
        setEmail('')
      }
    } catch {
      setErro(t('negocio.emConstrucao.erro'))
    }

    setAEnviar(false)
  }

  return (
    <section className="form-page" style={{ textAlign: 'center' }}>
      <h1>{t('negocio.emConstrucao.titulo')}</h1>
      <p>{t('negocio.emConstrucao.texto')}</p>

      {enviado ? (
        <p className="form-mensagem">{t('negocio.emConstrucao.obrigado')}</p>
      ) : (
        <form onSubmit={handleSubmit} className="form" style={{ marginTop: '1.5rem' }}>
          <label>
            {t('negocio.emConstrucao.emailLabel')}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('negocio.emConstrucao.emailPlaceholder')}
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? t('negocio.emConstrucao.aEnviar') : t('negocio.emConstrucao.quero')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
