'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { ServicoBoleto } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { useRouter } from 'next/navigation'

export default function MeusServicosPage() {
  const router = useRouter()
  const { t } = useLocale()
  const CATEGORIAS_T: Record<string, string> = {
    criancas: t('ms.cuidarCriancas'), idosos: t('ms.cuidarIdosos'), animais: t('ms.cuidarAnimais'),
    aulas: t('ms.aulas'), jardinagem: t('ms.jardinagem'), informatica: t('ms.informatica'), outro: t('ms.outro'),
  }
  const [servicos, setServicos] = useState<ServicoBoleto[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }

      const { data } = await supabase
        .from('boletos_servicos')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setServicos((data as unknown as ServicoBoleto[]) || [])
      setLoading(false)
    }
    carregar()
  }, [router])

  if (loading) return <p>{t('ms.aCarregar')}</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>{t('ms.titulo')}</h1>
      </div>

      {servicos.length === 0 && (
        <p className="empty-state">{t('ms.aindaNao')}</p>
      )}

      <ul className="dashboard-produtos-lista">
        {servicos.map((servico) => (
          <li key={servico.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {servico.foto_url && (
                // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                <img
                  src={servico.foto_url}
                  alt=""
                  style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                />
              )}
              <div>
                <strong>{servico.titulo}</strong> · {CATEGORIAS_T[servico.categoria] || servico.categoria}
                <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                  {servico.disponibilidade_flexivel
                    ? t('flex.label')
                    : `${servico.disponibilidade_horas}h ${servico.disponibilidade_minutos}min ${t('ms.semana')}`} ·{' '}
                  {servico.ativo ? t('ms.ativo') : t('ms.inativo')}
                </p>
              </div>
            </div>
            <a href={`/banco-servicos/${servico.id}/editar`} className="btn btn-secondary">
              {t('ms.editar')}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
