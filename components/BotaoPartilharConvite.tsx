'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  /** Caminho relativo do convite (ex: "/perfil/cooperativa/entrar?cooperativa=123"). */
  caminho: string
  /** Texto do botão (por omissão, "📋 Copiar link"). */
  rotulo?: string
  className?: string
  style?: React.CSSProperties
}

// Botão "Copiar link": copia o link do convite e mostra "Link copiado!"
// durante uns segundos.
export default function BotaoPartilharConvite({ caminho, rotulo, className, style }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${caminho}`)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sem acesso à área de transferência — não faz nada.
    }
  }

  return (
    <button
      type="button"
      className={className || 'btn btn-secondary'}
      onClick={copiar}
      style={style || { padding: '0.3rem 0.7rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
    >
      {copiado ? `✓ ${t('partilhar.linkCopiado')}` : rotulo || `📋 ${t('partilhar.copiarLink')}`}
    </button>
  )
}
