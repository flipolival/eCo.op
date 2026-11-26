'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import ReenviarConfirmacao from '@/components/ReenviarConfirmacao'
import { caminhoSeguro } from '@/lib/proximo'

export default function LoginPage() {
  const { t } = useLocale()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [emailPorConfirmar, setEmailPorConfirmar] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  // Destino pedido por um link (ex: convite para uma comunidade), lido no browser.
  const [proximo, setProximo] = useState<string | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só é possível ler o endereço no browser
    setProximo(caminhoSeguro(new URLSearchParams(window.location.search).get('next')))
  }, [])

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

    router.push(proximo || (produtor ? '/produtor/dashboard' : '/forum'))
  }

  return (
    <section className="form-page">
      <h1>{t('login.titulo')}</h1>
      <p>{t('login.subtitulo')}</p>
      {proximo && <p className="form-mensagem">{t('login.paraContinuar')}</p>}
      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('login.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          {t('login.palavraPasse')}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <div className="form-botoes-lado-a-lado">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? t('login.aEntrar') : t('login.titulo')}
          </button>
          <a
            href={proximo ? `/registo?next=${encodeURIComponent(proximo)}` : '/registo'}
            className="btn btn-branco"
          >
            {t('nav.criarConta')}
          </a>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        {emailPorConfirmar && <ReenviarConfirmacao email={email} redirectPath="/forum" />}
      </form>
      <p className="aviso-legal"><a href="/recuperar-password">{t('login.esqueciPassword')}</a></p>
      <p className="aviso-legal">{t('login.aindaNaoTens')} <a href={proximo ? `/registo?next=${encodeURIComponent(proximo)}` : '/registo'}>{t('login.registaTe')}</a></p>
    </section>
  )
}
