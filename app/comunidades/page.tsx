'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import { criarComunidade, entrarNaComunidade, listarMinhasComunidades } from '@/lib/comunidades'

export default function ComunidadesPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [comunidades, setComunidades] = useState<Comunidade[]>([])
  const [loading, setLoading] = useState(true)

  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aCriar, setACriar] = useState(false)
  const [erroCriar, setErroCriar] = useState('')

  const [codigoEntrar, setCodigoEntrar] = useState('')
  const [aEntrar, setAEntrar] = useState(false)
  const [erroEntrar, setErroEntrar] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

    const lista = await listarMinhasComunidades(supabase, userData.user.id)
    setComunidades(lista)
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
     
  }, [])

  async function submeterCriar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setACriar(true)
    setErroCriar('')

    const supabase = createClient()
    const resultado = await criarComunidade(supabase, userId, nome, descricao)

    if (resultado.erro) {
      setErroCriar(resultado.erro)
      setACriar(false)
      return
    }

    setNome('')
    setDescricao('')
    await carregar()
    setACriar(false)
  }

  async function submeterEntrar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setAEntrar(true)
    setErroEntrar('')

    const supabase = createClient()
    const resultado = await entrarNaComunidade(supabase, userId, codigoEntrar)

    if (resultado.erro) {
      setErroEntrar(resultado.erro)
      setAEntrar(false)
      return
    }

    setCodigoEntrar('')
    await carregar()
    setAEntrar(false)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('comu.titulo')}</h1>
      <p>{t('comu.subtitulo')}</p>

      {comunidades.length === 0 && <p className="empty-state">{t('comu.aindaNenhuma')}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', margin: '1rem 0' }}>
        {comunidades.map((c) => (
          <a
            key={c.id}
            href={`/comunidades/${c.id}`}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textAlign: 'left', width: '100%' }}
          >
            {c.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={c.foto_url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '50%', flexShrink: 0 }} />
            ) : (
              <span
                aria-hidden="true"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: 'var(--creme-escuro)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {c.nome ? c.nome[0].toUpperCase() : '?'}
              </span>
            )}
            <span>
              <strong>{c.nome}</strong>
              {c.descricao && <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'normal' }}>{c.descricao}</span>}
            </span>
          </a>
        ))}
      </div>

      <form onSubmit={submeterEntrar} className="form" style={{ marginTop: '1.5rem' }}>
        <h2>{t('comu.entrarComCodigo')}</h2>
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

      <form onSubmit={submeterCriar} className="form" style={{ marginTop: '1.5rem' }}>
        <h2>{t('comu.criarNova')}</h2>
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
