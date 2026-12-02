'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { loginComRetorno } from '@/lib/proximo'
import { listarCooperativasDoMembro } from '@/lib/cooperativasMembro'
import { hrefDoSite } from '@/lib/urlSite'

type CooperativaOpcao = {
  id: string
  nome: string
  email_publico: string | null
  telefone: string | null
  site: string | null
}

export default function EntrarCooperativaPage() {
  const { t } = useLocale()
  const [loading, setLoading] = useState(true)
  const [cooperativas, setCooperativas] = useState<CooperativaOpcao[]>([])
  // Cooperativas de que já sou membro: não aparecem na lista (pode-se pertencer a várias).
  const [minhasIds, setMinhasIds] = useState<string[]>([])
  const [conviteJaMembro, setConviteJaMembro] = useState<string | null>(null)
  const [escolhidaId, setEscolhidaId] = useState('')
  const [resposta, setResposta] = useState<'sim' | 'nao' | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState<{ enviado: boolean; paraAdmin: boolean } | null>(null)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = loginComRetorno()
        return
      }

      const minhas = await listarCooperativasDoMembro(supabase, userData.user.id)
      setMinhasIds(minhas.map((c) => c.id))

      const { data } = await supabase
        .from('cooperativas')
        .select('id, nome, email_publico, telefone, site')
        .order('nome')
      const lista = (data as CooperativaOpcao[]) || []
      setCooperativas(lista)

      // Link de convite: /perfil/cooperativa/entrar?cooperativa=<id> já escolhe a cooperativa.
      const convidada = new URLSearchParams(window.location.search).get('cooperativa')
      const jaSou = minhas.find((c) => c.id === convidada)
      if (jaSou) setConviteJaMembro(jaSou.nome)
      else if (convidada && lista.some((c) => c.id === convidada)) setEscolhidaId(convidada)
      setLoading(false)
    }
    carregar()
     
  }, [])

  const disponiveis = cooperativas.filter((c) => !minhasIds.includes(c.id))
  const escolhida = disponiveis.find((c) => c.id === escolhidaId) || null

  function escolher(id: string) {
    setEscolhidaId(id)
    setResposta(null)
    setErro('')
    setResultado(null)
  }

  async function pedirEntrada() {
    if (!escolhida) return
    setAEnviar(true)
    setErro('')
    try {
      const r = await fetch('/api/cooperativa/pedir-entrada', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cooperativaId: escolhida.id }),
      })
      const dados = await r.json()
      if (!r.ok) {
        setErro(dados.error || t('mcoop.erroGenerico'))
      } else {
        setResultado({ enviado: !!dados.enviado, paraAdmin: !!dados.paraAdmin })
      }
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
      <h1>{t('mcoop.botaoEntrar')}</h1>

      {resultado ? (
        <div className="produtor-box">
          <p style={{ marginTop: 0 }}>
            <strong>{t('mcoop.pedidoRegistado', { nome: escolhida?.nome || '' })}</strong>
          </p>
          <p>{resultado.paraAdmin ? t('mcoop.enviadoAdmin') : t('mcoop.aguardaCooperativa')}</p>
          {!resultado.enviado && <p className="form-mensagem form-mensagem--erro">{t('mcoop.emailNaoEnviado')}</p>}
          <a href="/perfil/cooperativa" className="btn btn-secondary">
            {t('mcoop.voltar')}
          </a>
        </div>
      ) : (
        <div className="form">
          {conviteJaMembro && <p className="form-mensagem">{t('mcoop.jaEsMembro', { nome: conviteJaMembro })}</p>}
          <label>
            {t('mcoop.escolheCooperativa')}
            <select value={escolhidaId} onChange={(e) => escolher(e.target.value)}>
              <option value="">{t('mcoop.escolhePlaceholder')}</option>
              {disponiveis.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>

          <p style={{ color: 'var(--texto-suave)', margin: 0 }}>
            {t('mcoop.naoEstaNaLista')} <a href="/perfil/cooperativa/registar">{t('mcoop.botaoRegistar')}</a>
          </p>

          {escolhida && (
            <div className="produtor-box" style={{ marginTop: '1rem' }}>
              <p style={{ marginTop: 0, fontWeight: 600 }}>{t('mcoop.perguntaRegisto')}</p>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={resposta === 'sim' ? 'btn btn-primary' : 'btn btn-secondary'}
                  aria-pressed={resposta === 'sim'}
                  onClick={() => setResposta('sim')}
                >
                  {t('mcoop.sim')}
                </button>
                <button
                  type="button"
                  className={resposta === 'nao' ? 'btn btn-primary' : 'btn btn-secondary'}
                  aria-pressed={resposta === 'nao'}
                  onClick={() => setResposta('nao')}
                >
                  {t('mcoop.nao')}
                </button>
              </div>

              {resposta === 'sim' && (
                <div style={{ marginTop: '1rem' }}>
                  <p>{t('mcoop.explicaSim', { nome: escolhida.nome })}</p>
                  <button type="button" className="btn btn-primary" disabled={aEnviar} onClick={pedirEntrada}>
                    {aEnviar ? t('mcoop.aEnviar') : t('mcoop.pedirEntrada')}
                  </button>
                  {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
                </div>
              )}

              {resposta === 'nao' && (
                <div style={{ marginTop: '1rem' }}>
                  <p>{t('mcoop.explicaNao', { nome: escolhida.nome })}</p>
                  {escolhida.email_publico ? (
                    <p>
                      ✉️ <a href={`mailto:${escolhida.email_publico}`}>{escolhida.email_publico}</a>
                    </p>
                  ) : (
                    <p className="form-mensagem">{t('mcoop.semEmail')}</p>
                  )}
                  {escolhida.telefone && <p>📞 {escolhida.telefone}</p>}
                  {escolhida.site && (
                    <p>
                      🔗{' '}
                      {hrefDoSite(escolhida.site) ? (
                        <a href={hrefDoSite(escolhida.site)!} target="_blank" rel="noopener noreferrer">
                          {escolhida.site}
                        </a>
                      ) : (
                        escolhida.site
                      )}
                    </p>
                  )}
                  <p style={{ color: 'var(--texto-suave)' }}>{t('mcoop.depoisDeRegistar')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
