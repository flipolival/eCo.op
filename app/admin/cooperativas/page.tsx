'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type Pendente = { user_id: string; nome_exibicao: string; tipo: string; cooperativa_nome: string }
type Cooperativa = {
  id: string
  nome: string
  estado: string
  stripe_subscription_id: string | null
  email_faturacao: string | null
}

export default function AdminCooperativasPage() {
  const { t } = useLocale()
  const [adminUserId, setAdminUserId] = useState<string | null>(null)
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null)
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [cooperativas, setCooperativas] = useState<Cooperativa[]>([])
  const [emailsPorCooperativa, setEmailsPorCooperativa] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [aProcessar, setAProcessar] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setAdminUserId(userData.user.id)

    const resposta = await fetch(`/api/admin/listar-cooperativas-pendentes?adminUserId=${userData.user.id}`)
    if (!resposta.ok) {
      setEhAdmin(false)
      setLoading(false)
      return
    }
    const dados = await resposta.json()
    setEhAdmin(true)
    setPendentes(dados.pendentes || [])

    const { data: coops } = await supabase
      .from('cooperativas')
      .select('id, nome, estado, stripe_subscription_id, email_faturacao')
      .order('nome')
    setCooperativas(coops || [])

    setLoading(false)
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function processar(targetUserId: string, acao: 'confirmar' | 'rejeitar') {
    if (!adminUserId) return
    setAProcessar(targetUserId)
    setErro('')
    try {
      const resposta = await fetch('/api/admin/confirmar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUserId, targetUserId, acao }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
      } else {
        await carregar()
      }
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  async function iniciarCobranca(cooperativaId: string) {
    if (!adminUserId) return
    const emailFaturacao = (emailsPorCooperativa[cooperativaId] || '').trim()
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
        window.location.href = dados.url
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

  function nomeTipo(tipo: string) {
    if (tipo === 'produtor') return t('admincoop.produtor')
    if (tipo === 'negocio') return t('admincoop.negocio')
    return t('admincoop.consumidor')
  }

  if (loading) return <p>{t('admincoop.aCarregar')}</p>
  if (ehAdmin === false) return <p>{t('admincoop.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('admincoop.titulo')}</h1>
      <p>{t('admincoop.subtitulo')}</p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {pendentes.length === 0 && <p className="empty-state">{t('admincoop.semPendentes')}</p>}

      <ul className="forum-lista-respostas">
        {pendentes.map((p) => (
          <li key={p.user_id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{p.nome_exibicao}</strong> ({nomeTipo(p.tipo)})
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                  {p.cooperativa_nome}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => processar(p.user_id, 'confirmar')}
                  disabled={aProcessar === p.user_id}
                >
                  {aProcessar === p.user_id ? t('admincoop.aProcessar') : t('admincoop.confirmar')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ color: '#c1633b', borderColor: '#c1633b' }}
                  onClick={() => processar(p.user_id, 'rejeitar')}
                  disabled={aProcessar === p.user_id}
                >
                  {t('admincoop.rejeitar')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <h2 style={{ marginTop: '2rem' }}>{t('admincoop.mensalidadesTitulo')}</h2>
      <p>{t('admincoop.mensalidadesSubtitulo')}</p>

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
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => iniciarCobranca(c.id)}
                    disabled={aProcessar === c.id}
                  >
                    {aProcessar === c.id ? t('admincoop.aProcessar') : t('admincoop.iniciarCobranca')}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <a href="/perfil" className="btn btn-secondary" style={{ marginTop: '1rem' }}>{t('admincoop.voltarPerfil')}</a>
    </section>
  )
}
