'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  /** Caminho relativo do convite (ex: "/comunidades/entrar?codigo=AB3D9F2K"). */
  caminho: string
  /** Estilo do botão (por exemplo, para encaixar numa grelha). */
  style?: React.CSSProperties
}

// Botão único "Copiar link do convite".
export default function BotaoConvite({ caminho, style }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  function copiar() {
    navigator.clipboard
      .writeText(`${window.location.origin}${caminho}`)
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 2000)
      })
      .catch(() => {})
  }

  return (
    <button type="button" className="btn btn-secondary" style={style} onClick={copiar}>
      {copiado ? t('partilhar.linkCopiado') : `📋 ${t('convite.copiar')}`}
    </button>
  )
}
