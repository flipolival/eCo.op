'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

export default function LoginPage() {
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
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })

    if (error || !data.user) {
      setErro(error?.message || 'Erro ao entrar.')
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
      <h1>Entrar</h1>
      <p>Entra com a tua conta de consumidor ou de produtor.</p>
      <form onSubmit={handleSubmit} className="form">
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Palavra-passe
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'A entrar...' : 'Entrar'}
        </button>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
      <p className="aviso-legal">Ainda não tens conta? <a href="/registo">Criar conta de consumidor/negócio</a> ou <a href="/produtor/registo">registar como produtor</a>.</p>
    </section>
  )
}
