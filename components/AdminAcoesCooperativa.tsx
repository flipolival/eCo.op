'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'
import EditarCooperativaAdmin, { type CooperativaEditavel } from '@/components/EditarCooperativaAdmin'

// Botões "Editar" e "Eliminar" para o administrador da eCo.op, no perfil de cada cooperativa.
export default function AdminAcoesCooperativa({
  cooperativa,
  nMembros,
}: {
  cooperativa: CooperativaEditavel
  nMembros: number
}) {
  const { t } = useLocale()
  const [aEditar, setAEditar] = useState(false)
  const [aProcessar, setAProcessar] = useState(false)
  const [erro, setErro] = useState('')

  async function eliminar() {
    if (!window.confirm(t('admincoop.confirmarEliminar', { nome: cooperativa.nome, n: nMembros }))) return
    setAProcessar(true)
    setErro('')
    try {
      const resposta = await fetch('/api/admin/eliminar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cooperativa.id }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) setErro(dados.error || 'Erro.')
      else window.location.href = '/cooperativas'
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    }
    setAProcessar(false)
  }

  const estiloBotao: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: '3rem',
    boxSizing: 'border-box',
    margin: 0,
  }

  return (
    <div style={{ marginTop: '0.5rem' }}>
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
        <button type="button" className="btn btn-secondary" style={estiloBotao} disabled={aProcessar} onClick={() => setAEditar((v) => !v)}>
          {t('admincoop.editar')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ ...estiloBotao, color: '#614051', borderColor: 'var(--cor-logo)' }}
          disabled={aProcessar}
          onClick={eliminar}
        >
          {aProcessar ? t('admincoop.aProcessar') : t('admincoop.eliminar')}
        </button>
      </div>
      {aEditar && (
        <EditarCooperativaAdmin
          cooperativa={cooperativa}
          onCancelar={() => setAEditar(false)}
          onGuardado={() => window.location.reload()}
        />
      )}
    </div>
  )
}
