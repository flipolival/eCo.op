'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function RegistarCooperativaPage() {
  const { t } = useLocale()
  const [loading, setLoading] = useState(true)
  const [jaMembro, setJaMembro] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [descricao, setDescricao] = useState('')
  const [declaro, setDeclaro] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_nome, cooperativa_confirmada')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      if (perfil?.cooperativa_confirmada) setJaMembro(perfil.cooperativa_nome || t('coop.rotulo'))
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function submeter(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')
    try {
      const r = await fetch('/api/cooperativa/registar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, localidade, descricao }),
      })
      const dados = await r.json()
      if (!r.ok) setErro(dados.error || t('mcoop.erroGenerico'))
      else setEnviado(true)
    } catch {
      setErro(t('mcoop.erroGenerico'))
    }
    setAEnviar(false)
  }

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <p>
        <a href="/perfil/cooperativa">{t('mcoop.voltar')}</a>
      </p>
      <h1>{t('mcoop.botaoRegistar')}</h1>

      {jaMembro ? (
        <p className="form-mensagem">{t('mcoop.jaEsMembro', { nome: jaMembro })}</p>
      ) : enviado ? (
        <div className="produtor-box">
          <p style={{ marginTop: 0 }}>
            <strong>{t('mcoop.registoEnviado', { nome })}</strong>
          </p>
          <p>{t('mcoop.registoAguarda')}</p>
          <a href="/perfil/cooperativa" className="btn btn-secondary">
            {t('mcoop.voltar')}
          </a>
        </div>
      ) : (
        <form onSubmit={submeter} className="form">
          <p style={{ color: 'var(--texto-suave)' }}>{t('mcoop.registoIntro')}</p>
          <label>
            {t('coop.nomeCooperativa')}
            <input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder={t('coop.placeholderNome')} />
          </label>
          <label>
            {t('mcoop.emailCooperativa')}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            {t('mcoop.localidadeOpcional')}
            <input value={localidade} onChange={(e) => setLocalidade(e.target.value)} />
          </label>
          <label>
            {t('mcoop.descricaoOpcional')}
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </label>
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
            <input type="checkbox" checked={declaro} onChange={(e) => setDeclaro(e.target.checked)} required style={{ marginTop: '0.3rem' }} />
            <span>{t('mcoop.declaro')}</span>
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar || !declaro}>
            {aEnviar ? t('mcoop.aEnviar') : t('mcoop.enviarRegisto')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
