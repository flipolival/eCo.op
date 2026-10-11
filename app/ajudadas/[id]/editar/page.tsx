'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { CandidaturaJeira, PontoMapa, ProjetoJeira, TarefaJeira } from '@/lib/supabase'
import {
  ESTADOS_JEIRA,
  RAMOS_JEIRA,
  alternarTarefaJeira,
  nomeDoEstado,
  nomeDoRamo,
  atualizarEstadoCandidaturaJeira,
  atualizarProjetoJeira,
  criarTarefaJeira,
  eliminarProjetoJeira,
  eliminarTarefaJeira,
  listarCandidaturasJeira,
  listarTarefasJeira,
  obterProjetoJeira,
} from '@/lib/jeira'
import SelecionarPontoMapa from '@/components/SelecionarPontoMapa'

export default function EditarProjetoJeiraPage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [userId, setUserId] = useState<string | null>(null)
  const [podeEditar, setPodeEditar] = useState<boolean | null>(null)
  const [tarefas, setTarefas] = useState<TarefaJeira[]>([])
  const [candidaturas, setCandidaturas] = useState<CandidaturaJeira[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [ramo, setRamo] = useState<string>(RAMOS_JEIRA[0].valor)
  const [vagas, setVagas] = useState('1')
  const [prazo, setPrazo] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFim, setHoraFim] = useState('')
  const [localizacao, setLocalizacao] = useState('')
  const [ponto, setPonto] = useState<PontoMapa | null>(null)
  const [estado, setEstado] = useState<string>(ESTADOS_JEIRA[0].valor)
  const [aGuardar, setAGuardar] = useState(false)

  const [novaTarefa, setNovaTarefa] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

    const projeto = await obterProjetoJeira(supabase, params.id)
    if (!projeto || projeto.criado_por !== userData.user.id) {
      setPodeEditar(false)
      setLoading(false)
      return
    }
    setPodeEditar(true)
    setTitulo(projeto.titulo)
    setDescricao(projeto.descricao || '')
    setRamo(projeto.ramo)
    setVagas(String(projeto.vagas))
    setPrazo(projeto.prazo || '')
    setDataFim(projeto.data_fim || '')
    setHoraInicio((projeto.hora_inicio || '').slice(0, 5))
    setHoraFim((projeto.hora_fim || '').slice(0, 5))
    setLocalizacao(projeto.localizacao || '')
    setPonto(projeto.regiao?.[0] || null)
    setEstado(projeto.estado)

    setTarefas(await listarTarefasJeira(supabase, params.id))
    setCandidaturas(await listarCandidaturasJeira(supabase, params.id))
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega dados; o setState só corre depois dos await
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (dataFim && prazo && dataFim < prazo) {
      setErro(t('jeira.erroDataFim'))
      return
    }
    if (horaInicio && horaFim && (!dataFim || dataFim === prazo) && horaFim <= horaInicio) {
      setErro(t('jeira.erroHoraFim'))
      return
    }

    setAGuardar(true)

    const supabase = createClient()
    const resultado = await atualizarProjetoJeira(supabase, params.id, {
      titulo,
      descricao,
      ramo,
      vagas: parseInt(vagas) || 1,
      prazo: prazo || null,
      dataFim: dataFim || null,
      horaInicio: horaInicio || null,
      horaFim: horaFim || null,
      localizacao,
      ponto,
      estado,
    })

    if (resultado.erro) {
      setErro(resultado.erro)
    }
    setAGuardar(false)
  }

  async function eliminarProjeto() {
    if (!window.confirm(t('jeira.confirmarEliminar'))) return
    const supabase = createClient()
    await eliminarProjetoJeira(supabase, params.id)
    router.push('/ajudadas')
  }

  async function adicionarTarefa(e: React.FormEvent) {
    e.preventDefault()
    if (!novaTarefa.trim()) return
    const supabase = createClient()
    await criarTarefaJeira(supabase, params.id, novaTarefa)
    setNovaTarefa('')
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  async function alternarTarefa(tarefaId: string, concluidaAtual: boolean) {
    const supabase = createClient()
    await alternarTarefaJeira(supabase, tarefaId, !concluidaAtual)
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  async function apagarTarefa(tarefaId: string) {
    const supabase = createClient()
    await eliminarTarefaJeira(supabase, tarefaId)
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  async function responderCandidatura(candidaturaId: string, novoEstado: string) {
    const supabase = createClient()
    await atualizarEstadoCandidaturaJeira(supabase, candidaturaId, novoEstado)
    setCandidaturas(await listarCandidaturasJeira(supabase, params.id))
  }

  if (loading) return <p>{t('jeira.aCarregar')}</p>
  if (!podeEditar) return <p>{t('jeira.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('jeira.gerir')}{titulo ? ` — ${titulo}` : ''}</h1>

      <form onSubmit={guardar} className="form">
        <label>
          {t('jeira.tituloProjeto')}
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        </label>
        <label>
          {t('jeira.descricao')}
          <textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <div className="form-row">
          <label>
            {t('jeira.ramo')}
            <select value={ramo} onChange={(e) => setRamo(e.target.value)}>
              {RAMOS_JEIRA.map((r) => (
                <option key={r.valor} value={r.valor}>{r.emoji} {nomeDoRamo(r.valor, t)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('jeira.vagasLabel')}
            <input type="number" min="1" placeholder="1" value={vagas} onChange={(e) => setVagas(e.target.value)} />
          </label>
        </div>
        <div className="form-row">
          <label>
            {t('jeira.prazo')}
            <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          </label>
          <label>
            {t('jeira.dataAte')}
            <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} min={prazo || undefined} disabled={!prazo} />
          </label>
        </div>
        <div className="form-row">
          <label>
            {t('jeira.horaInicio')}
            <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} disabled={!prazo} />
          </label>
          <label>
            {t('jeira.horaFim')}
            <input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} disabled={!prazo || !horaInicio} />
          </label>
        </div>
        <label>
          {t('jeira.localizacao')}
          <SelecionarPontoMapa
            valorInicial={ponto}
            onChange={setPonto}
            localidade={localizacao}
            onLocalidadeChange={setLocalizacao}
          />
        </label>
        <div className="form-row">
          <label>
            {t('jeira.estado')}
            <select value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS_JEIRA.map((es) => (
                <option key={es.valor} value={es.valor}>{nomeDoEstado(es.valor, t)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="botoes-acao-grupo">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? t('jeira.aGuardar') : t('jeira.guardarAlteracoes')}
          </button>
          <button type="button" className="btn btn-secondary" style={{ color: '#614051', borderColor: 'var(--cor-logo)' }} onClick={eliminarProjeto}>
            {t('jeira.eliminarProjeto')}
          </button>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>

      <h2 style={{ marginTop: '2rem' }}>{t('jeira.tarefas')}</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {tarefas.map((tarefa) => (
          <li key={tarefa.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0' }}>
            <input type="checkbox" checked={tarefa.concluida} onChange={() => alternarTarefa(tarefa.id, tarefa.concluida)} style={{ width: 'auto' }} />
            <span style={{ flex: 1, textDecoration: tarefa.concluida ? 'line-through' : undefined }}>{tarefa.titulo}</span>
            <button type="button" className="btn-ghost" onClick={() => apagarTarefa(tarefa.id)}>{t('jeira.eliminarTarefa')}</button>
          </li>
        ))}
      </ul>
      <form onSubmit={adicionarTarefa} className="form" style={{ flexDirection: 'row', gap: '0.5rem', alignItems: 'flex-end' }}>
        <label style={{ flex: 1 }}>
          {t('jeira.novaTarefa')}
          <input value={novaTarefa} onChange={(e) => setNovaTarefa(e.target.value)} placeholder={t('jeira.placeholderTarefa')} />
        </label>
        <button type="submit" className="btn btn-secondary">{t('jeira.adicionar')}</button>
      </form>

      <h2 style={{ marginTop: '2rem' }}>{t('jeira.candidaturas')}</h2>
      {candidaturas.length === 0 ? (
        <p className="empty-state">{t('jeira.semCandidaturas')}</p>
      ) : (
        <ul className="forum-lista-respostas">
          {candidaturas.map((c) => (
            <li key={c.id} className="forum-resposta">
              <p style={{ margin: 0, fontWeight: 600 }}>
                {c.user_id ? (
                  <a href={`/utilizadores/${c.user_id}`}>{c.perfis?.nome_exibicao || t('bsd.utilizador')}</a>
                ) : (
                  <>{c.nome_convidado} <span style={{ fontWeight: 400, color: 'var(--texto-suave)' }}>({t('jeira.candidatoConvidado')} — {c.email_convidado})</span></>
                )}
              </p>
              {c.mensagem && <p style={{ margin: '0.3rem 0' }}>{c.mensagem}</p>}
              <p style={{ margin: '0.3rem 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                {t('jeira.estadoCandidatura')}: {t(`jeira.estadoCand.${c.estado}`)}
              </p>
              {c.estado === 'pendente' && (
                <div className="botoes-acao-grupo">
                  <button type="button" className="btn btn-primary" onClick={() => responderCandidatura(c.id, 'aceite')}>
                    {t('jeira.aceitar')}
                  </button>
                  <button type="button" className="btn btn-secondary" style={{ color: '#614051', borderColor: 'var(--cor-logo)' }} onClick={() => responderCandidatura(c.id, 'recusado')}>
                    {t('jeira.recusar')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <a href={`/ajudadas/${params.id}`} className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>{t('jeira.verProjeto')}</a>
    </section>
  )
}
