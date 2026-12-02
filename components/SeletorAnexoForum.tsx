'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

const TAMANHO_MAXIMO_MB = 5

type Props = {
  onFicheiro: (ficheiro: File | null) => void
}

export default function SeletorAnexoForum({ onFicheiro }: Props) {
  const { t } = useLocale()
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
      setErro(t('forum.ficheiroGrande', { mb: TAMANHO_MAXIMO_MB }))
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
      {t('forum.anexoOpcional', { mb: TAMANHO_MAXIMO_MB })}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.odt,.ods"
        onChange={handleChange}
      />
      {nomeFicheiro && <small>Selecionado: {nomeFicheiro}</small>}
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
    </label>
  )
}
