'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { ItemBiblioteca } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { useRouter } from 'next/navigation'

const CATEGORIAS: Record<string, string> = {
  ferramentas: 'Ferramentas',
  jardim: 'Jardim',
  cozinha: 'Cozinha',
  eletronica: 'Eletrónica',
  desporto: 'Desporto',
  'casa-quarto': 'Casa / quarto',
  outro: 'Outro',
}

export default function MeusItensPage() {
  const router = useRouter()
  const { t, tt } = useLocale()
  const [itens, setItens] = useState<ItemBiblioteca[]>([])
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
        .from('biblioteca_itens')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setItens((data as unknown as ItemBiblioteca[]) || [])
      setLoading(false)
    }
    carregar()
  }, [router])

  if (loading) return <p>{t('bibmi.aCarregar')}</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>{t('bibmi.titulo')}</h1>
      </div>

      {itens.length === 0 && (
        <p className="empty-state">{t('bibmi.aindaNao')}</p>
      )}

      <ul className="dashboard-produtos-lista">
        {itens.map((item) => (
          <li key={item.id}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {item.foto_url && (
                // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                <img
                  src={item.foto_url}
                  alt=""
                  style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                />
              )}
              <div>
                <strong>{item.titulo}</strong> · {tt(CATEGORIAS[item.categoria] || item.categoria)}
                <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                  {item.taxa_desgaste > 0 ? `${item.taxa_desgaste}β/${t('bibmi.emprestimo')}` : t('bibmi.gratis')} ·{' '}
                  {item.disponivel ? t('bibmi.disponivel') : t('bibmi.indisponivel')}
                </p>
              </div>
            </div>
            <a href={`/biblioteca/${item.id}/editar`} className="btn btn-secondary">
              {t('bibmi.editar')}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
