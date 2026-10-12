'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import MapaCooperativas from '@/components/MapaCooperativas'

type CooperativaDiretorio = {
  id: string
  nome: string
  descricao: string | null
  localidade: string | null
  foto_url: string | null
  ramos: string[] | null
  email_publico: string | null
  site: string | null
  telefone: string | null
  ponto: { lat: number; lng: number } | null
}

// Diretório público de todas as cooperativas registadas na app.
// Cada cooperativa abre o seu perfil público (/cooperativas/[id]).
export default function DiretorioCooperativasPage() {
  const { t } = useLocale()
  const [cooperativas, setCooperativas] = useState<CooperativaDiretorio[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(false)
  const [pesquisa, setPesquisa] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('cooperativas')
        .select('id, nome, descricao, localidade, foto_url, ramos, email_publico, site, telefone, ponto')
        .order('nome', { ascending: true })

      if (error) setErro(true)
      else setCooperativas((data || []) as CooperativaDiretorio[])
      setLoading(false)
    }
    carregar()
  }, [])

  const filtradas = useMemo(() => {
    const termo = pesquisa.trim().toLowerCase()
    if (!termo) return cooperativas
    return cooperativas.filter(
      (c) =>
        c.nome.toLowerCase().includes(termo) ||
        (c.localidade || '').toLowerCase().includes(termo) ||
        (c.descricao || '').toLowerCase().includes(termo) ||
        (c.ramos || []).some((r) => t(`ramo.${r}`).toLowerCase().includes(termo))
    )
  }, [cooperativas, pesquisa, t])

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('dir.titulo')}</h1>
      <p style={{ color: 'var(--texto-suave)' }}>{t('dir.descricao')}</p>

      {erro && <p className="form-mensagem">{t('dir.erro')}</p>}

      {!erro && cooperativas.length > 0 && (
        <input
          type="search"
          value={pesquisa}
          onChange={(e) => setPesquisa(e.target.value)}
          placeholder={t('dir.pesquisar')}
          aria-label={t('dir.pesquisar')}
          style={{ width: '100%', boxSizing: 'border-box', margin: '0.5rem 0 1rem' }}
        />
      )}

      {!erro && cooperativas.length === 0 && <p className="empty-state">{t('dir.vazio')}</p>}
      {!erro && cooperativas.length > 0 && filtradas.length === 0 && (
        <p className="empty-state">{t('dir.semResultados')}</p>
      )}

      {!erro && filtradas.length > 0 && <MapaCooperativas cooperativas={filtradas} />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', margin: '1rem 0' }}>
        {filtradas.map((c) => (
          <a
            key={c.id}
            href={`/cooperativas/${c.id}`}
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
              {c.localidade && <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'normal' }}>📍 {c.localidade}</span>}
              {c.ramos && c.ramos.length > 0 && (
                <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'normal' }}>
                  {c.ramos.map((r) => t(`ramo.${r}`)).join(' · ')}
                </span>
              )}
              {c.descricao && <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'normal' }}>{c.descricao}</span>}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}
