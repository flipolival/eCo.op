'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  titulo?: string
  // Caminho relativo do item (ex: "/ajudadas/123"). Por omissão, usa a
  // própria página (window.location.href).
  caminho?: string
}

// Botão único "Copiar link": copia o link do item para a área de transferência.
export default function BotaoPartilhar({ caminho }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  function copiarLink() {
    const url = caminho ? `${window.location.origin}${caminho}` : window.location.href
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 2000)
      })
      .catch(() => {})
  }

  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={copiarLink}
      style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
    >
      {copiado ? `✓ ${t('partilhar.linkCopiado')}` : `📋 ${t('partilhar.copiarLink')}`}
    </button>
  )
}
