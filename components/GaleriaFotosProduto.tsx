'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

export default function GaleriaFotosProduto({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const { t } = useLocale()
  const [ativa, setAtiva] = useState(0)

  if (!fotos || fotos.length === 0) {
    return (
      <div className="produto-detalhe-imagem-foto">
        <div className="produto-imagem-placeholder">{t('pubp.semFoto')}</div>
      </div>
    )
  }

  return (
    <div>
      <div className="produto-detalhe-imagem-foto">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image */}
        <img src={fotos[ativa]} alt={titulo} />
      </div>
      {fotos.length > 1 && (
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
          {fotos.map((foto, i) => (
            <button
              key={foto + i}
              type="button"
              onClick={() => setAtiva(i)}
              style={{
                padding: 0,
                border: i === ativa ? '2px solid var(--verde-escuro)' : '2px solid transparent',
                borderRadius: '0.4rem',
                overflow: 'hidden',
                cursor: 'pointer',
                background: 'none',
                width: '3.5rem',
                height: '3.5rem',
                flexShrink: 0,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image */}
              <img src={foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
