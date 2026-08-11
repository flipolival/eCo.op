'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  titulo: string
}

// Partilha o link da página atual: usa a folha de partilha nativa quando
// disponível (Web Share API — funciona também dentro da app Android) e,
// caso contrário, copia o link para a área de transferência.
export default function BotaoPartilhar({ titulo }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  async function partilhar() {
    const url = window.location.href

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: titulo, url })
      } catch {
        // Utilizador cancelou a folha de partilha — não faz nada.
      }
      return
    }

    navigator.clipboard.writeText(url).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }

  return (
    <button type="button" className="btn btn-secondary" onClick={partilhar}>
      {copiado ? t('partilhar.linkCopiado') : `🔗 ${t('partilhar.partilhar')}`}
    </button>
  )
}
