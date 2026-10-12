'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { RAMOS_COOPERATIVA } from '@/lib/ramosCooperativa'
import MapaCooperativas from '@/components/MapaCooperativas'

type CooperativaDiretorio = {
  id: string
  nome: string
  localidade: string | null
  ramos: string[] | null
  ponto: { lat: number; lng: number } | null
  foto_url: string | null
}

// Ignora maiúsculas e acentos ao comparar textos.
const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Diretório público de todas as cooperativas registadas na app: mostra só o
// nome, a localização e os ramos. O resto da informação está no perfil de
// cada cooperativa (/cooperativas/[id]).
export default function DiretorioCooperativasPage() {
  const { t } = useLocale()
  const [cooperativas, setCooperativas] = useState<CooperativaDiretorio[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState(false)
  const [pesquisa, setPesquisa] = useState('')
  const [filtroLocalizacao, setFiltroLocalizacao] = useState('')
  const [filtroRamo, setFiltroRamo] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('cooperativas')
        .select('id, nome, localidade, ramos, ponto, foto_url')
        .order('nome', { ascending: true })

      if (error) setErro(true)
      else setCooperativas((data || []) as CooperativaDiretorio[])
      setLoading(false)
    }
    carregar()
  }, [])

  // Só oferece, no filtro, os ramos que alguma cooperativa tem.
  const ramosDisponiveis = useMemo(() => {
    const usados = new Set(cooperativas.flatMap((c) => c.ramos || []))
    return RAMOS_COOPERATIVA.filter((r) => usados.has(r))
  }, [cooperativas])

  const filtradas = useMemo(() => {
    const termoNome = normalizar(pesquisa)
    const termoLocal = normalizar(filtroLocalizacao)
    return cooperativas.filter(
      (c) =>
        (!termoNome || normalizar(c.nome).includes(termoNome)) &&
        (!termoLocal || normalizar(c.localidade || '').includes(termoLocal)) &&
        (!filtroRamo || (c.ramos || []).includes(filtroRamo))
    )
  }, [cooperativas, pesquisa, filtroLocalizacao, filtroRamo])

  const haFiltros = !!(pesquisa || filtroLocalizacao || filtroRamo)

  function limparFiltros() {
    setPesquisa('')
    setFiltroLocalizacao('')
    setFiltroRamo('')
  }

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('dir.titulo')}</h1>
      <p style={{ color: 'var(--texto-suave)' }}>{t('dir.descricao')}</p>

      {erro && <p className="form-mensagem">{t('dir.erro')}</p>}

      {!erro && cooperativas.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', margin: '0.5rem 0 1rem' }}>
          <input
            type="search"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder={t('dir.pesquisar')}
            aria-label={t('dir.pesquisar')}
            style={{ width: '100%', boxSizing: 'border-box' }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem' }}>
            <input
              type="search"
              value={filtroLocalizacao}
              onChange={(e) => setFiltroLocalizacao(e.target.value)}
              placeholder={t('dir.filtroLocalizacao')}
              aria-label={t('dir.filtroLocalizacao')}
              style={{ width: '100%', boxSizing: 'border-box' }}
            />
            <select
              value={filtroRamo}
              onChange={(e) => setFiltroRamo(e.target.value)}
              aria-label={t('dir.filtroRamo')}
              style={{ width: '100%', boxSizing: 'border-box' }}
            >
              <option value="">{t('dir.todosRamos')}</option>
              {ramosDisponiveis.map((r) => (
                <option key={r} value={r}>
                  {t(`ramo.${r}`)}
                </option>
              ))}
            </select>
          </div>
          {haFiltros && (
            <button type="button" className="btn btn-secondary" onClick={limparFiltros} style={{ alignSelf: 'flex-start' }}>
              {t('dir.limparFiltros')}
            </button>
          )}
        </div>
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
            {c.foto_url && (
              // eslint-disable-next-line @next/next/no-img-element -- remote logo, host not configured for next/image
              <img
                src={c.foto_url}
                alt=""
                loading="lazy"
                style={{ width: 48, height: 48, flexShrink: 0, objectFit: 'contain', background: '#fff', borderRadius: 8 }}
              />
            )}
            <span style={{ minWidth: 0 }}>
              <strong>{c.nome}</strong>
              {c.localidade && <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'normal' }}>📍 {c.localidade}</span>}
              {c.ramos && c.ramos.length > 0 && (
                <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 'normal' }}>
                  {c.ramos.map((r) => t(`ramo.${r}`)).join(' · ')}
                </span>
              )}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}
