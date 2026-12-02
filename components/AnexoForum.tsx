'use client'

import { useLocale } from '@/lib/i18n'
import { urlAnexoPermitido } from '@/lib/imagemForum'
type Props = {
  url?: string | null
  nome?: string | null
  tipo?: string | null
}

export default function AnexoForum({ url, nome, tipo }: Props) {
  const { t } = useLocale()
  // Qualquer anexo, imagem ou ficheiro, tem de estar no armazenamento da app.
  if (!url || !urlAnexoPermitido(url)) return null

  const ehImagem = tipo?.startsWith('image/')

  if (ehImagem) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: '0.6rem' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image */}
        <img
          src={url}
          alt={nome || t('forum.imagemAnexada')}
          style={{ maxWidth: '260px', maxHeight: '260px', borderRadius: '8px', border: '1px solid var(--borda)', display: 'block' }}
        />
      </a>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="btn btn-secondary"
      style={{ display: 'inline-block', marginTop: '0.6rem', fontSize: '0.85rem' }}
    >
      📎 {nome || t('forum.ficheiroAnexado')}
    </a>
  )
}
