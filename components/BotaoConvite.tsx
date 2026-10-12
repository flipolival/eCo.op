'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

type Props = {
  /** Caminho relativo do convite (ex: "/comunidades/entrar?codigo=AB3D9F2K"). */
  caminho: string
  /** Nome da comunidade/cooperativa (título da partilha). */
  nome: string
  /** Chave de tradução da mensagem que acompanha o link; recebe {nome}. */
  textoChave: string
  /** Estilo aplicado a ambos os botões (por exemplo, para encaixar numa grelha). */
  style?: React.CSSProperties
  /** Mostra também o botão "Copiar link do convite" (por omissão, sim). */
  mostrarCopiar?: boolean
}

// Dois botões: "Partilhar convite" (folha de partilha nativa, ou copia o link
// quando não existe) e "Copiar link do convite".
export default function BotaoConvite({ caminho, nome, textoChave, style, mostrarCopiar = true }: Props) {
  const { t } = useLocale()
  const [copiado, setCopiado] = useState(false)

  const obterUrl = () => `${window.location.origin}${caminho}`

  function copiar() {
    navigator.clipboard
      .writeText(obterUrl())
      .then(() => {
        setCopiado(true)
        setTimeout(() => setCopiado(false), 2000)
      })
      .catch(() => {})
  }

  async function partilhar() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: nome, text: t(textoChave, { nome }), url: obterUrl() })
      } catch {
        // Partilha cancelada pela pessoa — não faz nada.
      }
      return
    }
    copiar()
  }

  return (
    <>
      <button type="button" className="btn btn-secondary" style={style} onClick={partilhar}>
        🔗 {t('convite.partilhar')}
      </button>
      {mostrarCopiar && (
        <button type="button" className="btn btn-secondary" style={style} onClick={copiar}>
          {copiado ? t('partilhar.linkCopiado') : `📋 ${t('convite.copiar')}`}
        </button>
      )}
    </>
  )
}
