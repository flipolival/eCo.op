'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import {
  criarComunidade,
  entrarNaComunidade,
  listarMinhasComunidades,
  regenerarCodigoConvite,
  sairDaComunidade,
} from '@/lib/comunidades'

export default function ComunidadesPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [comunidades, setComunidades] = useState<Comunidade[]>([])
  const [loading, setLoading] = useState(true)
  const [codigoCopiado, setCodigoCopiado] = useState<string | null>(null)

  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aCriar, setACriar] = useState(false)
  const [erroCriar, setErroCriar] = useState('')

  const [codigoEntrar, setCodigoEntrar] = useState('')
  const [aEntrar, setAEntrar] = useState(false)
  const [erroEntrar, setErroEntrar] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

    const lista = await listarMinhasComunidades(supabase, userData.user.id)
    setComunidades(lista)
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
     
  }, [])

  async function submeterCriar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setACriar(true)
    setErroCriar('')

    const supabase = createClient()
    const resultado = await criarComunidade(supabase, userId, nome, descricao)

    if (resultado.erro) {
      setErroCriar(resultado.erro)
      setACriar(false)
      return
    }

    setNome('')
    setDescricao('')
    await carregar()
    setACriar(false)
  }

  async function submeterEntrar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setAEntrar(true)
    setErroEntrar('')

    const supabase = createClient()
    const resultado = await entrarNaComunidade(supabase, userId, codigoEntrar)

    if (resultado.erro) {
      setErroEntrar(resultado.erro)
      setAEntrar(false)
      return
    }

    setCodigoEntrar('')
    await carregar()
    setAEntrar(false)
  }

  async function regenerar(comunidadeId: string) {
    const supabase = createClient()
    await regenerarCodigoConvite(supabase, comunidadeId)
    await carregar()
  }

  async function sair(comunidadeId: string) {
    if (!userId) return
    if (!window.confirm(t('comu.confirmarSair'))) return
    const supabase = createClient()
    await sairDaComunidade(supabase, userId, comunidadeId)
    await carregar()
  }

  function copiarCodigo(codigo: string) {
    navigator.clipboard.writeText(codigo).catch(() => {})
    setCodigoCopiado(codigo)
    setTimeout(() => setCodigoCopiado(null), 2000)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('comu.titulo')}</h1>
      <p>{t('comu.subtitulo')}</p>

      {comunidades.length === 0 && <p className="empty-state">{t('comu.aindaNenhuma')}</p>}

      <ul className="forum-lista-respostas">
        {comunidades.map((c) => (
          <li key={c.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {c.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                  <img src={c.foto_url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '50%', flexShrink: 0 }} />
                ) : (
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: '50%',
                      background: 'var(--creme-escuro)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {c.nome ? c.nome[0].toUpperCase() : '?'}
                  </div>
                )}
                <div>
                  <strong>{c.nome}</strong>
                  {c.descricao && <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>{c.descricao}</p>}
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                    {t('comu.codigoConvite')}: <strong style={{ letterSpacing: '0.05em' }}>{c.codigo_convite}</strong>
                  </p>
                </div>
              </div>
              <div className="botoes-acao-grupo">
                <a href={`/comunidades/${c.id}`} className="btn btn-secondary">{t('comu.verPerfil')}</a>
                <a href={`/comunidades/${c.id}/mensagens`} className="btn btn-secondary">{t('comu.conversar')}</a>
                <button type="button" className="btn btn-secondary" onClick={() => copiarCodigo(c.codigo_convite)}>
                  {codigoCopiado === c.codigo_convite ? t('comu.copiado') : t('comu.copiarCodigo')}
                </button>
                {c.criado_por === userId && (
                  <button type="button" className="btn btn-secondary" onClick={() => regenerar(c.id)}>
                    {t('comu.novoCodigo')}
                  </button>
                )}
                <button type="button" className="btn btn-secondary" style={{ color: '#614051', borderColor: 'var(--cor-logo)' }} onClick={() => sair(c.id)}>
                  {t('comu.sair')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={submeterEntrar} className="form" style={{ marginTop: '1.5rem' }}>
        <h2>{t('comu.entrarComCodigo')}</h2>
        <label>
          {t('comu.codigoConvite')}
          <input
            value={codigoEntrar}
            onChange={(e) => setCodigoEntrar(e.target.value)}
            required
            placeholder={t('comu.placeholderCodigo')}
            style={{ textTransform: 'uppercase' }}
          />
        </label>
        <button type="submit" className="btn btn-secondary" disabled={aEntrar}>
          {aEntrar ? t('comu.aEntrar') : t('comu.entrar')}
        </button>
        {erroEntrar && <p className="form-mensagem form-mensagem--erro">{erroEntrar}</p>}
      </form>

      <form onSubmit={submeterCriar} className="form" style={{ marginTop: '1.5rem' }}>
        <h2>{t('comu.criarNova')}</h2>
        <label>
          {t('comu.nomeComunidade')}
          <input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder={t('comu.placeholderNome')} />
        </label>
        <label>
          {t('comu.descricaoOpcional')}
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={aCriar}>
          {aCriar ? t('comu.aCriar') : t('comu.criar')}
        </button>
        {erroCriar && <p className="form-mensagem form-mensagem--erro">{erroCriar}</p>}
      </form>

    </section>
  )
}
