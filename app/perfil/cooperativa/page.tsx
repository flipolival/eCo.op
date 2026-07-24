'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function CooperativaPage() {
  const { t } = useLocale()
  const [cooperativaNome, setCooperativaNome] = useState<string | null>(null)
  const [confirmada, setConfirmada] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_nome, cooperativa_confirmada')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      setCooperativaNome(perfil?.cooperativa_nome || null)
      setConfirmada(!!perfil?.cooperativa_confirmada)
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('coop.titulo')}</h1>

      {!cooperativaNome && (
        <>
          <p>{t('coop.naoIndicaste')}</p>
          <a href="/perfil/editar" className="btn btn-primary">{t('coop.editarPerfil')}</a>
        </>
      )}

      {cooperativaNome && (
        <div className="produtor-box">
          <p style={{ margin: 0 }}>
            {t('coop.membroDe')} <strong>{cooperativaNome}</strong>
          </p>
          {confirmada ? (
            <p style={{ color: 'var(--verde-oliva)', fontWeight: 600 }}>{t('coop.confirmado')}</p>
          ) : (
            <p className="form-mensagem">{t('coop.aguardaAdmin')}</p>
          )}
        </div>
      )}

      <a href="/perfil" className="btn btn-secondary" style={{ marginTop: '1rem' }}>{t('coop.voltarPerfil')}</a>
    </section>
  )
}
