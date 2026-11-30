'use client'

import { useLocale } from '@/lib/i18n'
import BotaoPartilharConvite from './BotaoPartilharConvite'

// "Convidar novo membro": copia o link de convite da cooperativa. Tem o mesmo
// tamanho dos outros botões da grelha, com contorno e letras verdes e fundo branco.
export default function BotaoConvidarMembro({ caminho }: { caminho: string }) {
  const { t } = useLocale()
  return (
    <BotaoPartilharConvite
      caminho={caminho}
      rotulo={t('coop.convidarMembro')}
      className="btn btn-secondary"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        width: '100%',
        minHeight: '3rem',
        boxSizing: 'border-box',
        margin: 0,
        background: '#fff',
        borderColor: 'var(--verde-oliva)',
        color: 'var(--verde-oliva)',
      }}
    />
  )
}
