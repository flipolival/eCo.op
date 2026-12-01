'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import { listarMinhasComunidades } from '@/lib/comunidades'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const botaoGrelha: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  width: '100%',
  minHeight: '3rem',
  boxSizing: 'border-box',
  margin: 0,
}

export default function ComunidadesPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [comunidades, setComunidades] = useState<Comunidade[]>([])
  const [loading, setLoading] = useState(true)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      router.push('/login')
      return
    }

    const lista = await listarMinhasComunidades(supabase, userData.user.id)
    setComunidades(lista)
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

      <h2 style={{ marginTop: '2rem' }}>{t('comu.outrasAcoes')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
        <Link href="/comunidades/entrar" className="btn btn-secondary" style={botaoGrelha}>
          {t('comu.botaoEntrar')}
        </Link>
        <Link href="/comunidades/criar" className="btn btn-primary" style={botaoGrelha}>
          {t('comu.botaoCriar')}
        </Link>
      </div>
    </section>
  )
}
