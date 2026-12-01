'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { CandidaturaJeira, ProjetoJeira } from '@/lib/supabase'
import { listarMinhasCandidaturasJeira, listarProjetosJeira, nomeDoEstado, nomeDoRamo } from '@/lib/jeira'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function MeusProjetosJeiraPage() {
  const { t } = useLocale()
  const router = useRouter()
  const [projetos, setProjetos] = useState<ProjetoJeira[]>([])
  const [candidaturas, setCandidaturas] = useState<CandidaturaJeira[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.replace('/login')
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
  }, [router])

  if (loading) return <p>{t('jeira.aCarregar')}</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>{t('jeira.calendarioPessoal')}</h1>
        <Link href="/ajudadas/calendario" className="btn btn-secondary">{t('jeira.verCalendario')}</Link>
      </div>

      <h2>{t('jeira.projetosQueCriei')}</h2>
      {projetos.length === 0 ? (
        <p className="empty-state">{t('jeira.aindaNaoCriaste')}</p>
      ) : (
        <ul className="dashboard-produtos-lista">
          {projetos.map((p) => (
            <li key={p.id} style={{ padding: 0, gap: '0.75rem' }}>
              <a
                href={`/ajudadas/${p.id}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, minWidth: 0, padding: '1rem 0.5rem', textDecoration: 'none', color: 'inherit' }}
              >
                <div>
                  <strong>{p.titulo}</strong> · {nomeDoRamo(p.ramo, t)}
                  <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                    {nomeDoEstado(p.estado, t)} · {t('jeira.vagas')}: {p.vagas}
                  </p>
                </div>
              </a>
              <a href={`/ajudadas/${p.id}/editar`} className="btn btn-secondary" style={{ flexShrink: 0 }}>
                {t('jeira.editar')}
              </a>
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
            <li key={c.id} style={{ padding: 0 }}>
              <a
                href={`/ajudadas/${c.projeto_id}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '1rem 0.5rem', textDecoration: 'none', color: 'inherit' }}
              >
                <div>
                  <strong>{c.jeira_projetos?.titulo || t('jeira.projeto')}</strong>
                  <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                    {t('jeira.estadoCandidatura')}: {t(`jeira.estadoCand.${c.estado}`)}
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
