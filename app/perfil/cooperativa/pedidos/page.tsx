'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { useRouter } from 'next/navigation'

type Pedido = { id: string; userId: string; pessoa: string | null; cooperativaId: string; cooperativa: string; criadoEm: string }

// Pedidos de entrada nas cooperativas que a pessoa administra: são os próprios
// administradores da cooperativa que os confirmam ou rejeitam.
export default function PedidosEntradaCooperativaPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [loading, setLoading] = useState(true)
  const [ehAdmin, setEhAdmin] = useState(false)
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [aProcessar, setAProcessar] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      router.push('/login')
      return
    }
    const r = await fetch('/api/cooperativa/pedidos-pendentes')
    if (r.ok) {
      const dados = await r.json()
      setEhAdmin(!!dados.ehAdmin)
      setPedidos(dados.pedidos || [])
    }
    setLoading(false)
  }, [router])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
  }, [carregar])

  async function responder(pedidoId: string, acao: 'confirmar' | 'rejeitar') {
    setAProcessar(pedidoId)
    setErro('')
    try {
      const r = await fetch('/api/cooperativa/responder-pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pedidoId, acao }),
      })
      const dados = await r.json()
      if (!r.ok) setErro(dados.error || t('mcoop.erroGenerico'))
      else await carregar()
    } catch {
      setErro(t('mcoop.erroGenerico'))
    }
    setAProcessar(null)
  }

  if (loading) return <p>{t('coop.aCarregar')}</p>
  if (!ehAdmin) return <p>{t('pedcoop.semAcesso')}</p>

  return (
    <section className="form-page">
      <p>
        <a href="/perfil/cooperativa">{t('mcoop.voltar')}</a>
      </p>
      <h1>{t('pedcoop.titulo')}</h1>
      <p>{t('pedcoop.subtitulo')}</p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      {pedidos.length === 0 && <p className="empty-state">{t('pedcoop.semPedidos')}</p>}

      <ul className="forum-lista-respostas">
        {pedidos.map((p) => (
          <li key={p.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{p.pessoa || t('mcoop.umaPessoa')}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                  {p.cooperativa} · {new Date(p.criadoEm).toLocaleDateString()}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-primary" disabled={aProcessar === p.id} onClick={() => responder(p.id, 'confirmar')}>
                  {aProcessar === p.id ? t('admincoop.aProcessar') : t('mcoop.confirmarBotao')}
                </button>
                <button type="button" className="btn btn-secondary" disabled={aProcessar === p.id} onClick={() => responder(p.id, 'rejeitar')}>
                  {t('mcoop.rejeitarBotao')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
