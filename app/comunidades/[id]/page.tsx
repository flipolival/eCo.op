'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import {
  listarMembrosComunidade,
  obterComunidade,
  regenerarCodigoConvite,
  sairDaComunidade,
  type MembroComunidade,
} from '@/lib/comunidades'
import { obterEconomiaComunitaria, type EconomiaPorRamo } from '@/lib/economiaComunitaria'
import DiagramaEconomiaComunitaria from '@/components/DiagramaEconomiaComunitaria'
import BotaoConvite from '@/components/BotaoConvite'

export default function PerfilComunidadePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [comunidade, setComunidade] = useState<Comunidade | null>(null)
  const [membros, setMembros] = useState<MembroComunidade[]>([])
  const [economia, setEconomia] = useState<EconomiaPorRamo>({})
  const [erroEconomia, setErroEconomia] = useState('')
  const [loading, setLoading] = useState(true)
  const [codigoCopiado, setCodigoCopiado] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      setUserId(userData.user.id)

      const [dadosComunidade, listaMembros, resultadoEconomia] = await Promise.all([
        obterComunidade(supabase, params.id),
        listarMembrosComunidade(supabase, params.id),
        obterEconomiaComunitaria(supabase, params.id),
      ])

      setComunidade(dadosComunidade)
      setMembros(listaMembros)
      setEconomia(resultadoEconomia.dados)
      setErroEconomia(resultadoEconomia.erro || '')
      setLoading(false)
    }
    carregar()
  }, [params.id])

  function copiarCodigo() {
    if (!comunidade) return
    navigator.clipboard.writeText(comunidade.codigo_convite).catch(() => {})
    setCodigoCopiado(true)
    setTimeout(() => setCodigoCopiado(false), 2000)
  }

  async function gerarNovoCodigo() {
    if (!comunidade) return
    const supabase = createClient()
    const resultado = await regenerarCodigoConvite(supabase, comunidade.id)
    if (resultado.codigo) setComunidade({ ...comunidade, codigo_convite: resultado.codigo })
  }

  async function sair() {
    if (!comunidade || !userId) return
    if (!window.confirm(t('comu.confirmarSair'))) return
    const supabase = createClient()
    const resultado = await sairDaComunidade(supabase, userId, comunidade.id)
    if (!resultado.erro) window.location.href = '/comunidades'
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>
  if (!comunidade) return <p>{t('comu.naoEncontrada')}</p>

  return (
    <section className="form-page">
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', margin: '0 0 1.5rem' }}>
        {comunidade.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
          <img
            src={comunidade.foto_url}
            alt={comunidade.nome}
            style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
          />
        ) : (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: '50%',
              background: 'var(--creme-escuro)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
              flexShrink: 0,
            }}
          >
            {comunidade.nome ? comunidade.nome[0].toUpperCase() : '?'}
          </div>
        )}
        <div style={{ textAlign: 'left' }}>
          <h1 style={{ margin: 0 }}>{comunidade.nome}</h1>
          <p style={{ margin: 0, color: 'var(--texto-suave)' }}>
            {membros.length} {t('comu.membrosTitulo').toLowerCase()}
          </p>
        </div>
      </div>

      {comunidade.descricao && <p style={{ whiteSpace: 'pre-wrap' }}>{comunidade.descricao}</p>}

      <div className="botoes-acao-grupo">
        <a href={`/comunidades/${comunidade.id}/mensagens`} className="btn btn-primary">
          {t('comumsg.falarComComunidade')}
        </a>
        <a href={`/ajudadas?comunidade=${comunidade.id}`} className="btn btn-secondary">
          {t('jeira.titulo')}
        </a>
        {comunidade.criado_por === userId && (
          <a href={`/comunidades/${comunidade.id}/editar`} className="btn btn-secondary">
            {t('editcomu.editar')}
          </a>
        )}
      </div>

      <p style={{ margin: '1rem 0 0.5rem', color: 'var(--texto-suave)' }}>
        {t('comu.codigoConvite')}: <strong style={{ letterSpacing: '0.05em' }}>{comunidade.codigo_convite}</strong>
      </p>
      <div className="botoes-acao-grupo">
        <button type="button" className="btn btn-secondary" onClick={copiarCodigo}>
          {codigoCopiado ? t('comu.copiado') : t('comu.copiarCodigo')}
        </button>
        <BotaoConvite
          caminho={`/comunidades/entrar?codigo=${encodeURIComponent(comunidade.codigo_convite)}`}
          nome={comunidade.nome}
          textoChave="convite.textoComunidade"
        />
        {comunidade.criado_por === userId && (
          <button type="button" className="btn btn-secondary" onClick={gerarNovoCodigo}>
            {t('comu.novoCodigo')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          style={{ color: '#614051', borderColor: 'var(--cor-logo)' }}
          onClick={sair}
        >
          {t('comu.sair')}
        </button>
      </div>

      <h2 style={{ marginTop: '2rem' }}>{t('comu.membrosTitulo')}</h2>
      {membros.length === 0 ? (
        <p className="empty-state">{t('comu.semMembros')}</p>
      ) : (
        <ul className="forum-lista-respostas">
          {membros.map((m) => (
            <li key={m.user_id} className="forum-resposta" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {m.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                <img src={m.foto_url} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: '50%' }} />
              ) : (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: 'var(--creme-escuro)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {m.nome_exibicao ? m.nome_exibicao[0].toUpperCase() : '?'}
                </div>
              )}
              <a href={`/utilizadores/${m.user_id}`}>{m.nome_exibicao}</a>
            </li>
          ))}
        </ul>
      )}

      <h2 style={{ marginTop: '2rem' }}>{t('econ.titulo')}</h2>
      <p style={{ color: 'var(--texto-suave)' }}>{t('econ.subtitulo')}</p>
      {erroEconomia ? (
        <p className="form-mensagem form-mensagem--erro">{t('econ.erro')}</p>
      ) : (
        <DiagramaEconomiaComunitaria dados={economia} comunidadeId={comunidade.id} />
      )}
    </section>
  )
}
