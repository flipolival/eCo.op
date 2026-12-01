'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { criarComunidade } from '@/lib/comunidades'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function CriarComunidadePage() {
  const router = useRouter()
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aCriar, setACriar] = useState(false)
  const [erroCriar, setErroCriar] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.push('/login')
        return
      }
      setUserId(userData.user.id)
      setLoading(false)
    }
    carregar()
  }, [router])

  async function submeterCriar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setACriar(true)
    setErroCriar('')

    const supabase = createClient()
    const resultado = await criarComunidade(supabase, userId, nome, descricao)

    if (resultado.erro || !resultado.comunidade) {
      setErroCriar(resultado.erro || '')
      setACriar(false)
      return
    }

    // Segue para a comunidade acabada de criar.
    router.push(`/comunidades/${resultado.comunidade.id}`)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  return (
    <section className="form-page">
      <p>
        <Link href="/comunidades">{t('comu.voltarAsMinhas')}</Link>
      </p>

      <form onSubmit={submeterCriar} className="form">
        <h1>{t('comu.criarNova')}</h1>
        <label>
          {t('comu.nomeComunidade')}
          <input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder={t('comu.placeholderNome')} />
        </label>
        <label>
          {t('comu.descricaoOpcional')}
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={aCriar}>
          {aCriar ? t('comu.aCriar') : t('comu.criar')}
        </button>
        {erroCriar && <p className="form-mensagem form-mensagem--erro">{erroCriar}</p>}
      </form>
    </section>
  )
}
