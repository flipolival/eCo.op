'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

// Botão para um administrador da cooperativa nomear (ou deixar de nomear) outro membro como administrador.
export default function BotaoAdminMembro({
  cooperativaId,
  userId,
  eAdmin,
}: {
  cooperativaId: string
  userId: string
  eAdmin: boolean
}) {
  const { t } = useLocale()
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')

  async function alternar() {
    setAProcessar(true)
    setErro('')
    try {
      const r = await fetch('/api/cooperativa/definir-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cooperativaId, userId, eAdmin: !eAdmin }),
      })
      const dados = await r.json()
      if (!r.ok) setErro(dados.error || t('mcoop.erroGenerico'))
      else window.location.reload()
    } catch {
      setErro(t('mcoop.erroGenerico'))
    }
    setAProcessar(false)
  }

  return (
    <span style={{ marginLeft: 'auto', textAlign: 'right' }}>
      <button type="button" className="btn btn-secondary" disabled={aProcessar} onClick={alternar}>
        {eAdmin ? t('coop.removerAdmin') : t('coop.tornarAdmin')}
      </button>
      {erro && <span className="form-mensagem form-mensagem--erro" style={{ display: 'block' }}>{erro}</span>}
    </span>
  )
}
