'use client'

import { useRouter } from 'next/navigation'
import { useLocale } from '@/lib/i18n'

export default function BotaoVoltar() {
  const router = useRouter()
  const { t } = useLocale()

  return (
    <button
      type="button"
      onClick={() => router.back()}
      aria-label="Voltar à página anterior"
      title="Voltar"
      className="botao-voltar"
    >
      ← {t('nav.voltar')}
    </button>
  )
}
