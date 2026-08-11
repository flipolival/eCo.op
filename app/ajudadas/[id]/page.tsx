'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { ProjetoJeira, TarefaJeira } from '@/lib/supabase'
import { candidatarJeira, intervaloDatas, listarTarefasJeira, nomeDoEstado, nomeDoRamo, obterProjetoJeira } from '@/lib/jeira'
import { baixarICS, gerarConteudoICS, linkGoogleCalendar } from '@/lib/calendario'
import BotaoPartilhar from '@/components/BotaoPartilhar'

export default function ProjetoJeiraDetalhePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [projeto, setProjeto] = useState<ProjetoJeira | null>(null)
  const [tarefas, setTarefas] = useState<TarefaJeira[]>([])
  const [jaCandidatado, setJaCandidatado] = useState(false)
  const [loading, setLoading] = useState(true)

  const [mensagem, setMensagem] = useState('')
  const [nomeConvidado, setNomeConvidado] = useState('')
  const [emailConvidado, setEmailConvidado] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  const [emailConviteCalendario, setEmailConviteCalendario] = useState('')
  const [aEnviarConviteCalendario, setAEnviarConviteCalendario] = useState(false)
  const [conviteCalendarioEnviado, setConviteCalendarioEnviado] = useState(false)
  const [erroConviteCalendario, setErroConviteCalendario] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (userData.user) setUserId(userData.user.id)

      const dadosProjeto = await obterProjetoJeira(supabase, params.id)
      setProjeto(dadosProjeto)

      if (dadosProjeto) {
        setTarefas(await listarTarefasJeira(supabase, params.id))

        if (userData.user) {
          const { data: candidatura } = await supabase
            .from('jeira_candidaturas')
            .select('id')
            .eq('projeto_id', params.id)
            .eq('user_id', userData.user.id)
            .maybeSingle()
          setJaCandidatado(!!candidatura)
        }
      }

      setLoading(false)
    }
    carregar()
  }, [params.id])

  async function submeterCandidatura(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')

    const supabase = createClient()
    const resultado = await candidatarJeira(
      supabase,
      params.id,
      mensagem,
      userId ? { userId } : { nomeConvidado, emailConvidado }
    )

    if (resultado.erro) {
      setErro(resultado.erro)
      setAEnviar(false)
      return
    }

    setEnviado(true)
    setAEnviar(false)
  }

  async function enviarConviteCalendario(e: React.FormEvent) {
    e.preventDefault()
    if (!projeto?.prazo) return

    setAEnviarConviteCalendario(true)
    setErroConviteCalendario('')

    try {
      const resposta = await fetch('/api/enviar-convite-calendario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailConviteCalendario,
          titulo: projeto.titulo,
          descricao: projeto.descricao || '',
          dataInicio: projeto.prazo,
          dataFim: projeto.data_fim,
          link: window.location.href,
          uid: `ajudada-${projeto.id}`,
        }),
      })
      const dados = await resposta.json()
      if (!dados.enviado) {
        setErroConviteCalendario(dados.motivo || t('jeira.calendario.erroConvite'))
      } else {
        setConviteCalendarioEnviado(true)
        setEmailConviteCalendario('')
      }
    } catch {
      setErroConviteCalendario(t('jeira.calendario.erroConvite'))
    }
    setAEnviarConviteCalendario(false)
  }

  if (loading) return <p>{t('jeira.aCarregar')}</p>
  if (!projeto) return <p>{t('jeira.naoEncontrado')}</p>

  const souCriador = projeto.criado_por === userId

  return (
    <section className="produto-detalhe-pagina">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
        <h1>{projeto.titulo}</h1>
        <BotaoPartilhar titulo={projeto.titulo} />
      </div>
      <p className="produto-local">
        {t('bsd.por')}: <a href={`/utilizadores/${projeto.criado_por}`}>{projeto.perfis?.nome_exibicao || t('bsd.utilizador')}</a>
      </p>
      <p className="produto-preco">{nomeDoRamo(projeto.ramo)}</p>
      <p className="produto-quantidade">{t('jeira.estado')}: {nomeDoEstado(projeto.estado)}</p>
      <p className="produto-quantidade">{t('jeira.vagas')}: {projeto.vagas}</p>
      {projeto.prazo && (
        <p className="produto-quantidade">{t('jeira.prazo')}: {intervaloDatas(projeto.prazo, projeto.data_fim)}</p>
      )}
      {projeto.localizacao && (
        <p className="produto-local">📍 {projeto.localizacao}</p>
      )}
      {projeto.descricao && <p style={{ whiteSpace: 'pre-wrap' }}>{projeto.descricao}</p>}

      {projeto.prazo && (
        <div className="produtor-box">
          <h2>{t('jeira.calendario.titulo')}</h2>
          <div className="botoes-acao-grupo">
            <a
              href={linkGoogleCalendar(
                projeto.titulo,
                projeto.descricao || '',
                projeto.prazo,
                typeof window !== 'undefined' ? window.location.href : undefined,
                projeto.data_fim
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
            >
              {t('jeira.calendario.google')}
            </a>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                baixarICS(
                  `ajudada-${projeto.id}.ics`,
                  gerarConteudoICS(
                    projeto.titulo,
                    projeto.descricao || '',
                    projeto.prazo!,
                    projeto.id,
                    typeof window !== 'undefined' ? window.location.href : undefined,
                    projeto.data_fim
                  )
                )
              }
            >
              {t('jeira.calendario.ics')}
            </button>
          </div>

          <form
            onSubmit={enviarConviteCalendario}
            className="form"
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: '1rem' }}
          >
            <label style={{ flex: '1 1 220px' }}>
              {t('jeira.calendario.emailConvite')}
              <input
                type="email"
                required
                value={emailConviteCalendario}
                onChange={(e) => setEmailConviteCalendario(e.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-secondary" disabled={aEnviarConviteCalendario}>
              {aEnviarConviteCalendario ? t('jeira.calendario.aEnviarConvite') : t('jeira.calendario.enviarConvite')}
            </button>
            {conviteCalendarioEnviado && <p className="form-mensagem" style={{ flexBasis: '100%' }}>{t('jeira.calendario.conviteEnviado')}</p>}
            {erroConviteCalendario && <p className="form-mensagem form-mensagem--erro" style={{ flexBasis: '100%' }}>{erroConviteCalendario}</p>}
          </form>
        </div>
      )}

      {tarefas.length > 0 && (
        <div className="produtor-box">
          <h2>{t('jeira.tarefas')}</h2>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {tarefas.map((tarefa) => (
              <li key={tarefa.id} style={{ padding: '0.3rem 0' }}>
                {tarefa.concluida ? '✅' : '⬜'} {tarefa.titulo}
              </li>
            ))}
          </ul>
        </div>
      )}

      {souCriador ? (
        <div className="botoes-acao-grupo" style={{ marginTop: '1rem' }}>
          <a href={`/ajudadas/${projeto.id}/editar`} className="btn btn-primary">{t('jeira.gerir')}</a>
        </div>
      ) : enviado || jaCandidatado ? (
        <p className="form-mensagem">{t('jeira.candidaturaEnviada')}</p>
      ) : !userId && !projeto.partilha_mundo ? (
        <div className="produtor-box">
          <p>{t('jeira.precisaLoginComunidade')}</p>
          <a href="/login" className="btn btn-primary">{t('jeira.iniciarSessao')}</a>
        </div>
      ) : (
        <form onSubmit={submeterCandidatura} className="form produtor-box">
          <h2>{t('jeira.candidatar')}</h2>
          {!userId && (
            <>
              <p className="form-mensagem">{t('jeira.convidado.aviso')}</p>
              <label>
                {t('jeira.convidado.nome')}
                <input type="text" required value={nomeConvidado} onChange={(e) => setNomeConvidado(e.target.value)} />
              </label>
              <label>
                {t('jeira.convidado.email')}
                <input type="email" required value={emailConvidado} onChange={(e) => setEmailConvidado(e.target.value)} />
              </label>
            </>
          )}
          <label>
            {t('jeira.mensagemOpcional')}
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder={t('jeira.placeholderMensagem')} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? t('jeira.aEnviar') : t('jeira.candidatar')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
