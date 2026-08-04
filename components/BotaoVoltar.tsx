'use client'

import { useRouter } from 'next/navigation'

export default function BotaoVoltar() {
  const router = useRouter()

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
