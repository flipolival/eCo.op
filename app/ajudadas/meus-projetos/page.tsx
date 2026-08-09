'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { CandidaturaJeira, ProjetoJeira } from '@/lib/supabase'
import { listarMinhasCandidaturasJeira, listarProjetosJeira, nomeDoEstado, nomeDoRamo } from '@/lib/jeira'

export default function MeusProjetosJeiraPage() {
  const { t } = useLocale()
  const [projetos, setProjetos] = useState<ProjetoJeira[]>([])
  const [candidaturas, setCandidaturas] = useState<CandidaturaJeira[]>([])
  const [loading, setLoading] = useState(true)
  const [linkCopiadoId, setLinkCopiadoId] = useState<string | null>(null)

  function copiarConvite(id: string) {
    const url = `${window.location.origin}/ajudadas/${id}`
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopiadoId(id)
      setTimeout(() => setLinkCopiadoId((atual) => (atual === id ? null : atual)), 2000)
    })
  }

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data } = await supabase
        .from('jeira_projetos')
        .select('*')
        .eq('criado_por', userData.user.id)
        .order('criado_em', { ascending: false })
      setProjetos((data as ProjetoJeira[]) || [])

      setCandidaturas(await listarMinhasCandidaturasJeira(supabase, userData.user.id))
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>{t('jeira.aCarregar')}</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>{t('jeira.calendarioPessoal')}</h1>
        <a href="/ajudadas/calendario" className="btn btn-secondary">{t('jeira.verCalendario')}</a>
      </div>

      <h2>{t('jeira.projetosQueCriei')}</h2>
      {projetos.length === 0 ? (
        <p className="empty-state">{t('jeira.aindaNaoCriaste')}</p>
      ) : (
        <ul className="dashboard-produtos-lista">
          {projetos.map((p) => (
            <li key={p.id}>
              <div>
                <strong>{p.titulo}</strong> · {nomeDoRamo(p.ramo)}
                <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                  {nomeDoEstado(p.estado)} · {t('jeira.vagas')}: {p.vagas}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <a href={`/ajudadas/${p.id}/editar`} className="btn btn-secondary">{t('jeira.gerir')}</a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ borderColor: 'var(--terra)', color: 'var(--terra)' }}
                  onClick={() => copiarConvite(p.id)}
                >
                  {linkCopiadoId === p.id ? t('jeira.convite.copiado') : t('jeira.convite.botao')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 style={{ marginTop: '2rem' }}>{t('jeira.candidaturasQueFiz')}</h2>
      {candidaturas.length === 0 ? (
        <p className="empty-state">{t('jeira.aindaNaoTeCandidataste')}</p>
      ) : (
        <ul className="dashboard-produtos-lista">
          {candidaturas.map((c) => (
            <li key={c.id}>
              <div>
                <strong>{c.jeira_projetos?.titulo || t('jeira.projeto')}</strong>
                <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                  {t('jeira.estadoCandidatura')}: {t(`jeira.estadoCand.${c.estado}`)}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <a href={`/ajudadas/${c.projeto_id}`} className="btn btn-secondary">{t('jeira.verProjeto')}</a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ borderColor: 'var(--terra)', color: 'var(--terra)' }}
                  onClick={() => copiarConvite(c.projeto_id)}
                >
                  {linkCopiadoId === c.projeto_id ? t('jeira.convite.copiado') : t('jeira.convite.botao')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
