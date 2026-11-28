'use client'

import { useLocale } from '@/lib/i18n'
import BotaoPartilharConvite from './BotaoPartilharConvite'

// "Convidar novo membro": copia o link de convite da cooperativa (ou abre a
// partilha nativa). Tem o mesmo tamanho dos outros botões da grelha, a verde.
export default function BotaoConvidarMembro({ caminho }: { caminho: string }) {
  const { t } = useLocale()
  return (
    <BotaoPartilharConvite
      caminho={caminho}
      rotulo={t('coop.convidarMembro')}
      className="btn btn-primary"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        width: '100%',
        minHeight: '3rem',
        boxSizing: 'border-box',
        margin: 0,
        background: 'var(--verde-oliva)',
        borderColor: 'var(--verde-oliva)',
      }}
    />
  )
}
