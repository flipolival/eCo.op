'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function LoginProdutorPage() {
  const { t } = useLocale()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro(null)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setErro(error.message)
      setLoading(false)
      return
    }

    router.push('/produtor/dashboard')
  }

  return (
    <section className="form-page">
      <h1>{t('login.titulo')}</h1>
      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('login.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          {t('login.palavraPasse')}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('login.aEntrar') : t('login.titulo')}
        </button>
        {erro && <p className="form-mensagem">{erro}</p>}
      </form>
    </section>
  )
}
