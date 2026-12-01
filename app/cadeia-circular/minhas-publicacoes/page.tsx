'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { MaterialCircular } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { useRouter } from 'next/navigation'

const NOMES_ETAPA: Record<string, string> = {
  materia_prima: 'Matéria-prima',
  transformacao: 'Transformação',
  reutilizacao: 'Resíduos',
}

export default function MinhasPublicacoesCadeiaCircularPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [materiais, setMateriais] = useState<MaterialCircular[]>([])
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
        .from('materiais_circulares')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setMateriais((data as unknown as MaterialCircular[]) || [])
      setLoading(false)
    }
    carregar()
  }, [router])

  if (loading) return <p>{t('rmp.aCarregar')}</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>{t('rmp.titulo')}</h1>
      </div>

      {materiais.length === 0 && <p className="empty-state">{t('rmp.aindaNao')}</p>}

      <ul className="dashboard-produtos-lista">
        {materiais.map((material) => (
          <li key={material.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {material.foto_url && (
                // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                <img
                  src={material.foto_url}
                  alt=""
                  style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                />
              )}
              <div>
                <a href={`/cadeia-circular/${material.id}`}>
                  <strong>{material.titulo}</strong>
                </a>
                <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                  {NOMES_ETAPA[material.etapa] || material.etapa} · {material.categoria} ·{' '}
                  {material.ativo ? t('admincoop.estadoAtiva') : 'Desativada'}
                </p>
              </div>
            </div>
            <a href={`/cadeia-circular/${material.id}/editar`} className="btn btn-secondary">
              {t('rmp.editar')}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
