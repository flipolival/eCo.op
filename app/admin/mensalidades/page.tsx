'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type Cooperativa = {
  id: string
  nome: string
  estado: string
  stripe_subscription_id: string | null
  email_faturacao: string | null
}

// Mensalidades de cada cooperativa (só para administradores): estado da
// cobrança e início da cobrança por Stripe.
export default function AdminMensalidadesPage() {
  const { t } = useLocale()
  const [adminUserId, setAdminUserId] = useState<string | null>(null)
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null)
  const [cooperativas, setCooperativas] = useState<Cooperativa[]>([])
  const [emailsPorCooperativa, setEmailsPorCooperativa] = useState<Record<string, string>>({})
  const [aProcessar, setAProcessar] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      setAdminUserId(userData.user.id)

      const resposta = await fetch('/api/admin/sou-admin')
      const { admin } = await resposta.json()
      if (!admin) {
        setEhAdmin(false)
        return
      }
      setEhAdmin(true)

      const { data } = await supabase
        .from('cooperativas')
        .select('id, nome, estado, stripe_subscription_id, email_faturacao')
        .order('nome')
      setCooperativas(data || [])
    }
    carregar()
  }, [])

  async function iniciarCobranca(cooperativaId: string) {
    if (!adminUserId) return
    const emailFaturacao = (emailsPorCooperativa[cooperativaId] || cooperativas.find((c) => c.id === cooperativaId)?.email_faturacao || '').trim()
    if (!emailFaturacao) {
      setErro('Indica o email de faturação.')
      return
    }
    setAProcessar(cooperativaId)
    setErro('')
    try {
      const resposta = await fetch('/api/mensalidade/cooperativa-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUserId, cooperativaId, emailFaturacao }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
      } else if (dados.url) {
        window.location.assign(dados.url)
      }
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  function textoEstado(estado: string) {
    if (estado === 'ativa') return t('admincoop.estadoAtiva')
    if (estado === 'atrasada') return t('admincoop.estadoAtrasada')
    if (estado === 'cancelada') return t('admincoop.estadoCancelada')
    return t('admincoop.estadoTeste')
  }

  if (ehAdmin === null) return <p>{t('admincoop.aCarregar')}</p>
  if (ehAdmin === false) return <p>{t('admincoop.semAcesso')}</p>

  return (
    <section className="form-page">
      <a href="/admin/cooperativas">← {t('admincoop.voltarAdmin')}</a>
      <h1>{t('admincoop.mensalidadesTitulo')}</h1>
      <p>{t('admincoop.mensalidadesSubtitulo')}</p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <ul className="forum-lista-respostas">
        {cooperativas.map((c) => (
          <li key={c.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{c.nome}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                  {c.stripe_subscription_id ? textoEstado(c.estado) : t('admincoop.semStripe')}
                </p>
              </div>
              {!c.stripe_subscription_id && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="email"
                    placeholder={t('admincoop.emailFaturacao')}
                    value={emailsPorCooperativa[c.id] || c.email_faturacao || ''}
                    onChange={(e) => setEmailsPorCooperativa((s) => ({ ...s, [c.id]: e.target.value }))}
                  />
                  <button type="button" className="btn btn-primary" onClick={() => iniciarCobranca(c.id)} disabled={aProcessar === c.id}>
                    {aProcessar === c.id ? t('admincoop.aProcessar') : t('admincoop.iniciarCobranca')}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
