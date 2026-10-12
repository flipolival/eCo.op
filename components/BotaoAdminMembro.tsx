'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'

// Botões (pequenos, empilhados) para gerir um membro da cooperativa:
// nomear administrador (administradores e administrador geral), destituir administrador (só o administrador geral)
// e remover membro (administradores; só o administrador geral remove administradores).
export default function BotaoAdminMembro({
  cooperativaId,
  userId,
  nome,
  eAdmin,
  podeNomear,
  podeDestituir,
  podeRemover,
}: {
  cooperativaId: string
  userId: string
  nome: string
  eAdmin: boolean
  podeNomear: boolean
  podeDestituir: boolean
  podeRemover: boolean
}) {
  const { t } = useLocale()
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')

  async function chamar(url: string, corpo: Record<string, unknown>) {
    setAProcessar(true)
    setErro('')
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
      })
      const dados = await r.json()
      if (!r.ok) setErro(dados.error || t('mcoop.erroGenerico'))
      else window.location.reload()
    } catch {
      setErro(t('mcoop.erroGenerico'))
    }
    setAProcessar(false)
  }

  function alternarAdmin() {
    chamar('/api/cooperativa/definir-admin', { cooperativaId, userId, eAdmin: !eAdmin })
  }

  function removerMembro() {
    if (!window.confirm(t('coop.confirmarRemoverMembro', { nome }))) return
    chamar('/api/cooperativa/remover-membro', { cooperativaId, userId })
  }

  return (
    <span className="membro-acoes">
      {(eAdmin ? podeDestituir : podeNomear) && (
        <button type="button" className="btn btn-secondary btn-mini" disabled={aProcessar} onClick={alternarAdmin}>
          {eAdmin ? t('coop.removerAdmin') : t('coop.tornarAdmin')}
        </button>
      )}
      {podeRemover && (
        <button
          type="button"
          className="btn btn-secondary btn-mini"
          style={{ color: '#614051', borderColor: 'var(--cor-logo)' }}
          disabled={aProcessar}
          onClick={removerMembro}
        >
          {t('coop.removerMembro')}
        </button>
      )}
      {erro && <span className="form-mensagem form-mensagem--erro" style={{ display: 'block' }}>{erro}</span>}
    </span>
  )
}
