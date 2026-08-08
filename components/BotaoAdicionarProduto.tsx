'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function BotaoAdicionarProduto() {
  const { t } = useLocale()
  const [autenticado, setAutenticado] = useState(false)

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      setAutenticado(!!userData.user)
    }
    verificar()
  }, [])

  if (!autenticado) return null

  return (
    <a href="/produtos/novo" className="btn btn-primary">
      {t('prod.adicionarProduto')}
    </a>
  )
}
