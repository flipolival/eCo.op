'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import Link from 'next/link'

export default function BotaoAdicionarProduto() {
  const { t } = useLocale()
  const [autenticado, setAutenticado] = useState(false)
  const [ehProdutor, setEhProdutor] = useState(false)

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      setAutenticado(!!userData.user)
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

  if (!autenticado) return null

  return (
    <Link href="/produtos/novo" className="btn btn-primary">
      {ehProdutor ? t('prod.adicionarProduto') : t('prod.adicionarArtigoSegundaMao')}
    </Link>
  )
}
