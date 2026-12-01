'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import Link from 'next/link'

export default function ContactoPage() {
  const { t } = useLocale()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [assunto, setAssunto] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [website, setWebsite] = useState('') // armadilha para robôs
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  // Se a pessoa tem sessão iniciada, já traz o email preenchido.
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (data.user?.email) setEmail((atual) => atual || data.user!.email!)
      })
  }, [])

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')
    try {
      const resposta = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, assunto, mensagem, website }),
      })
      if (resposta.ok) {
        setEnviado(true)
        setAssunto('')
        setMensagem('')
      } else {
        setErro(t('contacto.form.erro'))
      }
    } catch {
      setErro(t('contacto.form.erro'))
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <section className="form-page">
      <div style={{ textAlign: 'center' }}>
        <h1>{t('contacto.titulo')}</h1>
        <p>
          {t('contacto.texto')} <a href="mailto:apoio@ecoop-app.com">apoio@ecoop-app.com</a>
        </p>
      </div>

      <h2 style={{ marginTop: '2rem' }}>{t('contacto.form.titulo')}</h2>
      {enviado ? (
        <p className="form-mensagem">{t('contacto.form.sucesso')}</p>
      ) : (
        <form onSubmit={enviar} className="form">
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
          <label>
            {t('contacto.form.nome')}
            <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={100} />
          </label>
          <label>
            {t('contacto.form.email')}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} />
          </label>
          <label>
            {t('contacto.form.assunto')}
            <input type="text" value={assunto} onChange={(e) => setAssunto(e.target.value)} maxLength={150} />
          </label>
          <label>
            {t('contacto.form.mensagem')}
            <textarea rows={6} value={mensagem} onChange={(e) => setMensagem(e.target.value)} required maxLength={5000} />
          </label>
          <input
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
          />
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? t('contacto.form.aEnviar') : t('contacto.form.enviar')}
          </button>
        </form>
      )}

      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <p>
          {t('contacto.feedback').split('{forum}')[0]}
          <Link href="/forum/novo">{t('contacto.forumLink')}</Link>
          {t('contacto.feedback').split('{forum}')[1]}
        </p>
        <p>
          {t('contacto.despedida')}
          <br />
          {t('contacto.equipa')}
        </p>
      </div>
    </section>
  )
}
