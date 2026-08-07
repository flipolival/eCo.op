'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function RedefinirPasswordPage() {
  const { t } = useLocale()
  const router = useRouter()
  const [temSessao, setTemSessao] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data } = await supabase.auth.getSession()
      setTemSessao(!!data.session)
    }
    verificar()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (password !== confirmarPassword) {
      setErro(t('redp.naoCoincide'))
      return
    }

    setAGuardar(true)
    const supabase = createClient()
    const { error } = await supabase.auth.updateUser({ password })
    setAGuardar(false)

    if (error) {
      setErro(error.message)
      return
    }

    setSucesso(true)
    setTimeout(() => router.push('/perfil'), 2000)
  }

  if (temSessao === null) return <p>{t('redp.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('redp.titulo')}</h1>

      {!temSessao ? (
        <>
          <p className="form-mensagem form-mensagem--erro">{t('redp.linkInvalido')}</p>
          <p className="aviso-legal"><a href="/recuperar-password">{t('redp.pedirNovoLink')}</a></p>
        </>
      ) : sucesso ? (
        <p className="form-mensagem">{t('redp.sucesso')}</p>
      ) : (
        <form onSubmit={handleSubmit} className="form">
          <label>
            {t('redp.novaPassword')}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
          </label>
          <label>
            {t('redp.confirmarPassword')}
            <input type="password" value={confirmarPassword} onChange={(e) => setConfirmarPassword(e.target.value)} minLength={6} required />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? t('redp.aGuardar') : t('redp.guardar')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
