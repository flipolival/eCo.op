'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { entrarNaComunidade } from '@/lib/comunidades'
import { loginComRetorno } from '@/lib/proximo'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function EntrarComunidadePage() {
  const router = useRouter()
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [codigoEntrar, setCodigoEntrar] = useState('')
  const [aEntrar, setAEntrar] = useState(false)
  const [erroEntrar, setErroEntrar] = useState('')
  // Nome da comunidade do convite, quando o link já traz o código.
  const [nomeConvite, setNomeConvite] = useState<string | null>(null)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = loginComRetorno()
        return
      }
      setUserId(userData.user.id)

      // Link de convite: /comunidades/entrar?codigo=XXXX
      const codigo = new URLSearchParams(window.location.search).get('codigo')?.trim().toUpperCase()
      if (codigo) {
        setCodigoEntrar(codigo)
        const { data } = await supabase.rpc('obter_comunidade_por_codigo', { p_codigo: codigo }).maybeSingle()
        const nome = (data as { nome?: string } | null)?.nome
        if (nome) setNomeConvite(nome)
      }
      setLoading(false)
    }
    carregar()
  }, [])

  async function submeterEntrar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setAEntrar(true)
    setErroEntrar('')

    const supabase = createClient()
    const resultado = await entrarNaComunidade(supabase, userId, codigoEntrar)

    if (resultado.erro || !resultado.comunidade) {
      setErroEntrar(resultado.erro || '')
      setAEntrar(false)
      return
    }

    // Segue para a comunidade a que acabou de entrar.
    router.push(`/comunidades/${resultado.comunidade.id}`)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  return (
    <section className="form-page">
      <p>
        <Link href="/comunidades">{t('comu.voltarAsMinhas')}</Link>
      </p>

      <form onSubmit={submeterEntrar} className="form">
        <h1>{t('comu.entrarComCodigo')}</h1>
        {nomeConvite && <p className="form-mensagem">{t('comu.conviteParaEntrar', { nome: nomeConvite })}</p>}
        <label>
          {t('comu.codigoConvite')}
          <input
            value={codigoEntrar}
            onChange={(e) => setCodigoEntrar(e.target.value)}
            required
            placeholder={t('comu.placeholderCodigo')}
            style={{ textTransform: 'uppercase' }}
          />
        </label>
        <button type="submit" className="btn btn-secondary" disabled={aEntrar}>
          {aEntrar ? t('comu.aEntrar') : t('comu.entrar')}
        </button>
        {erroEntrar && <p className="form-mensagem form-mensagem--erro">{erroEntrar}</p>}
      </form>
    </section>
  )
}
