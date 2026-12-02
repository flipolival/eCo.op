'use client'

import { useState } from 'react'

// Cores do tema para as iniciais, escolhidas pelo nome (a mesma pessoa tem sempre a mesma).
const CORES = ['#4d5f4f', '#662d91', '#8a6d1f', '#a4472a', '#3f6b73', '#6b5b3f']

function corDoNome(nome: string): string {
  let h = 0
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) | 0
  return CORES[Math.abs(h) % CORES.length]
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}

/**
 * Foto da pessoa ou do grupo; sem foto (ou se não carregar), as iniciais num
 * círculo colorido. Os grupos (cooperativa/comunidade) têm cantos arredondados
 * em vez de círculo, para se distinguirem à primeira vista.
 */
export default function AvatarConversa({
  nome,
  fotoUrl,
  grupo = false,
  tamanho = 48,
}: {
  nome: string
  fotoUrl?: string | null
  grupo?: boolean
  tamanho?: number
}) {
  const [falhou, setFalhou] = useState(false)
  const mostrarFoto = !!fotoUrl && !falhou
  return (
    <span
      className={`msg-avatar${grupo ? ' msg-avatar--grupo' : ''}`}
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.38, background: mostrarFoto ? 'var(--creme)' : corDoNome(nome) }}
      aria-hidden="true"
    >
      {mostrarFoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto carregada pelos utilizadores, domínio não configurado no next/image
        <img src={fotoUrl!} alt="" onError={() => setFalhou(true)} />
      ) : (
        iniciais(nome)
      )}
    </span>
  )
}
