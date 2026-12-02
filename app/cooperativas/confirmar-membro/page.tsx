'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLocale } from '@/lib/i18n'

type Pedido = { pessoa: string | null; cooperativa: string; estado: 'pendente' | 'confirmado' | 'rejeitado' }

export default function ConfirmarMembroPage() {
  const { t } = useLocale()
  return (
    <Suspense fallback={<p>{t('segmao.aCarregar')}</p>}>
      <ConfirmarMembroConteudo />
    </Suspense>
  )
}

// Página pública a que a cooperativa chega pelo link do email. Não exige conta:
// o token do link é o segredo. A resposta é dada com um clique explícito
// (não ao abrir o link), para que verificadores automáticos de email não decidam por nós.
function ConfirmarMembroConteudo() {
  const { t } = useLocale()
  const token = useSearchParams().get('token')
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(true)
  const [aResponder, setAResponder] = useState(false)
  const [respondido, setRespondido] = useState<'confirmar' | 'rejeitar' | null>(null)

  useEffect(() => {
    async function carregar() {
      if (!token) {
        setErro(t('mcoop.linkInvalido'))
        setLoading(false)
        return
      }
      const r = await fetch(`/api/cooperativa/pedido?token=${encodeURIComponent(token)}`)
      const dados = await r.json()
      if (!r.ok) setErro(r.status === 410 ? t('mcoop.linkExpirado') : t('mcoop.linkInvalido'))
      else setPedido(dados)
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  async function responder(acao: 'confirmar' | 'rejeitar') {
    setAResponder(true)
    setErro('')
    const r = await fetch('/api/cooperativa/pedido', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, acao }),
    })
    const dados = await r.json()
    if (!r.ok) setErro(r.status === 410 ? t('mcoop.linkExpirado') : dados.error || t('mcoop.erroGenerico'))
    else setRespondido(acao)
    setAResponder(false)
  }

  if (loading) return <p>{t('coop.aCarregar')}</p>

  const pessoa = pedido?.pessoa || t('mcoop.umaPessoa')

  return (
    <section className="form-page">
      <h1>{t('mcoop.confirmarTitulo')}</h1>

      {!pedido ? (
        <p className="form-mensagem form-mensagem--erro">{erro}</p>
      ) : respondido ? (
        <p className="form-mensagem">
          {respondido === 'confirmar'
            ? t('mcoop.respostaConfirmada', { pessoa, nome: pedido.cooperativa })
            : t('mcoop.respostaRejeitada', { pessoa, nome: pedido.cooperativa })}
        </p>
      ) : pedido.estado !== 'pendente' ? (
        <p className="form-mensagem">{t('mcoop.jaRespondido')}</p>
      ) : (
        <div className="produtor-box">
          <p style={{ marginTop: 0 }}>{t('mcoop.confirmarTexto', { pessoa, nome: pedido.cooperativa })}</p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" disabled={aResponder} onClick={() => responder('confirmar')}>
              {t('mcoop.confirmarBotao')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={aResponder} onClick={() => responder('rejeitar')}>
              {t('mcoop.rejeitarBotao')}
            </button>
          </div>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </div>
      )}
    </section>
  )
}
