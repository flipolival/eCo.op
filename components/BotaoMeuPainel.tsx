'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function BotaoMeuPainel() {
  const { t } = useLocale()
  const [autenticado, setAutenticado] = useState(false)
  const [ehProdutor, setEhProdutor] = useState(false)

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return
      setAutenticado(true)

      const { data: produtor } = await supabase
        .from('produtores')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      setEhProdutor(!!produtor)
    }
    verificar()
  }, [])

  if (!autenticado) return null

  return (
    <a
      href={ehProdutor ? '/produtor/dashboard' : '/minhas-encomendas'}
      className="btn btn-secondary"
      style={{ background: 'var(--verde-oliva)', color: 'white', borderColor: 'var(--verde-oliva)' }}
    >
      {t('prod.painel')}
    </a>
  )
}
