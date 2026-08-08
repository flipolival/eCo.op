'use client'

import { useRouter, usePathname } from 'next/navigation'

export default function BotaoVoltar() {
  const router = useRouter()
  const pathname = usePathname()

  if (pathname === '/') return null

  return (
    <button
      type="button"
      onClick={() => router.back()}
      aria-label="Voltar à página anterior"
      title="Voltar"
      className="botao-voltar"
    >
      ←
    </button>
  )
}
