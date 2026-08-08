'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function BotaoMeuPainel() {
  const { t } = useLocale()
  const [ehProdutor, setEhProdutor] = useState(false)

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      const { data: produtor } = await supabase
        .from('produtores')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      setEhProdutor(!!produtor)
    }
    verificar()
  }, [])

  if (!ehProdutor) return null

  return (
    <a href="/produtor/dashboard" className="btn btn-secondary">
      {t('prod.painel')}
    </a>
  )
}
