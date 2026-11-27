'use client'

import { useRouter, usePathname } from 'next/navigation'
import { useLocale } from '@/lib/i18n'

export default function BotaoVoltar() {
  const { t } = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  if (pathname === '/') return null

  return (
    <button
      type="button"
      onClick={() => router.back()}
      aria-label={t('geral.voltarPaginaAnterior')}
      title="Voltar"
      className="botao-voltar"
    >
      ←
    </button>
  )
}
