'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  /** Caminho relativo do convite (ex: "/perfil/cooperativa/entrar?cooperativa=123"). */
  caminho: string
}

// Botão "Partilhar": copia o link do convite e mostra "Link copiado!"
// durante uns segundos. Pensado para o canto superior direito da página.
export default function BotaoPartilharConvite({ caminho }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  async function partilhar() {
    const url = `${window.location.origin}${caminho}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sem acesso à área de transferência: tenta a folha de partilha nativa.
      if (navigator.share) {
        try {
          await navigator.share({ url })
        } catch {
          // Partilha cancelada — não faz nada.
        }
      }
    }
  }

  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={partilhar}
      style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
    >
      {copiado ? `✓ ${t('partilhar.linkCopiado')}` : `🔗 ${t('partilhar.partilhar')}`}
    </button>
  )
}
