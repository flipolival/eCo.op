'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import ReenviarConfirmacao from '@/components/ReenviarConfirmacao'

export default function LoginPage() {
  const { t } = useLocale()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [emailPorConfirmar, setEmailPorConfirmar] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro(null)
    setEmailPorConfirmar(false)

    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error || !data.user) {
      setErro(error?.message || 'Erro ao entrar.')
      if (error?.code === 'email_not_confirmed') setEmailPorConfirmar(true)
      setLoading(false)
      return
    }

    // Se for produtor, manda para o dashboard; caso contrário, manda para o fórum
    const { data: produtor } = await supabase
      .from('produtores')
      .select('id')
      .eq('user_id', data.user.id)
      .maybeSingle()

    router.push(produtor ? '/produtor/dashboard' : '/forum')
  }

  return (
    <section className="form-page">
      <h1>{t('login.titulo')}</h1>
      <p>{t('login.subtitulo')}</p>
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
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        {emailPorConfirmar && <ReenviarConfirmacao email={email} redirectPath="/forum" />}
      </form>
      <p className="aviso-legal"><a href="/recuperar-password">{t('login.esqueciPassword')}</a></p>
      <p className="aviso-legal">{t('login.aindaNaoTens')} <a href="/registo">{t('login.criarContaConsumidor')}</a> {t('login.ou')} <a href="/produtor/registo">{t('login.registarProdutor')}</a>.</p>
    </section>
  )
}
