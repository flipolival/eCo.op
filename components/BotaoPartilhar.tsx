'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  titulo: string
  // Caminho relativo do item a partilhar (ex: "/ajudadas/123"), para usar
  // em listas onde cada linha aponta para um item diferente da página
  // atual. Por omissão, partilha a própria página (window.location.href).
  caminho?: string
}

// Partilha o link do item: usa a folha de partilha nativa quando
// disponível (Web Share API — funciona também dentro da app Android) e,
// caso contrário, copia o link para a área de transferência.
export default function BotaoPartilhar({ titulo, caminho }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  function obterUrl() {
    return caminho ? `${window.location.origin}${caminho}` : window.location.href
  }

  function copiarLink() {
    navigator.clipboard.writeText(obterUrl()).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }

  async function partilhar() {
    const url = obterUrl()

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: titulo, url })
      } catch {
        // Utilizador cancelou a folha de partilha — não faz nada.
      }
      return
    }

    copiarLink()
  }

  const estiloBotao = { padding: '0.3rem 0.7rem', fontSize: '0.8rem', whiteSpace: 'nowrap' as const }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '0.4rem' }}>
      <button type="button" className="btn btn-secondary" onClick={partilhar} style={estiloBotao}>
        🔗 {t('partilhar.partilhar')}
      </button>
      <button type="button" className="btn btn-secondary" onClick={copiarLink} style={estiloBotao}>
        {copiado ? t('partilhar.linkCopiado') : `📋 ${t('partilhar.copiarLink')}`}
      </button>
    </div>
  )
}
