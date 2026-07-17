'use client'

import { useState } from 'react'

const TAMANHO_MAXIMO_MB = 5

type Props = {
  onFicheiro: (ficheiro: File | null) => void
}

export default function SeletorAnexoForum({ onFicheiro }: Props) {
  const [nomeFicheiro, setNomeFicheiro] = useState('')
  const [erro, setErro] = useState('')

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const ficheiro = e.target.files?.[0] || null
    setErro('')

    if (!ficheiro) {
      setNomeFicheiro('')
      onFicheiro(null)
      return
    }

    if (ficheiro.size > TAMANHO_MAXIMO_MB * 1024 * 1024) {
      setErro(`O ficheiro tem de ter menos de ${TAMANHO_MAXIMO_MB}MB.`)
      e.target.value = ''
      setNomeFicheiro('')
      onFicheiro(null)
      return
    }

    setNomeFicheiro(ficheiro.name)
    onFicheiro(ficheiro)
  }

  return (
    <label>
      Anexo (opcional — imagem ou ficheiro pequeno, até {TAMANHO_MAXIMO_MB}MB)
      <input type="file" onChange={handleChange} />
      {nomeFicheiro && <small>Selecionado: {nomeFicheiro}</small>}
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
    </label>
  )
}
