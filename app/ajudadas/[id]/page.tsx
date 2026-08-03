'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { ProjetoJeira, TarefaJeira } from '@/lib/supabase'
import { candidatarJeira, listarTarefasJeira, nomeDoEstado, nomeDoRamo, obterProjetoJeira } from '@/lib/jeira'

export default function ProjetoJeiraDetalhePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [projeto, setProjeto] = useState<ProjetoJeira | null>(null)
  const [tarefas, setTarefas] = useState<TarefaJeira[]>([])
  const [jaCandidatado, setJaCandidatado] = useState(false)
  const [loading, setLoading] = useState(true)

  const [mensagem, setMensagem] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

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
    if (!userId) {
      window.location.href = '/login'
      return
    }
    setAEnviar(true)
    setErro('')

    const supabase = createClient()
    const resultado = await candidatarJeira(supabase, userId, params.id, mensagem)

    if (resultado.erro) {
      setErro(resultado.erro)
      setAEnviar(false)
      return
    }

    setEnviado(true)
    setAEnviar(false)
  }

  if (loading) return <p>{t('jeira.aCarregar')}</p>
  if (!projeto) return <p>{t('jeira.naoEncontrado')}</p>

  const souCriador = projeto.criado_por === userId

  return (
    <section className="produto-detalhe-pagina">
      <h1>{projeto.titulo}</h1>
      <p className="produto-local">
        {t('bsd.por')}: <a href={`/utilizadores/${projeto.criado_por}`}>{projeto.perfis?.nome_exibicao || t('bsd.utilizador')}</a>
      </p>
      <p className="produto-preco">{nomeDoRamo(projeto.ramo)}</p>
      <p className="produto-quantidade">{t('jeira.estado')}: {nomeDoEstado(projeto.estado)}</p>
      <p className="produto-quantidade">{t('jeira.vagas')}: {projeto.vagas}</p>
      {projeto.prazo && (
        <p className="produto-quantidade">{t('jeira.prazo')}: {new Date(projeto.prazo).toLocaleDateString('pt-PT')}</p>
      )}
      {projeto.descricao && <p style={{ whiteSpace: 'pre-wrap' }}>{projeto.descricao}</p>}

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
      ) : (
        <form onSubmit={submeterCandidatura} className="form produtor-box">
          <h2>{t('jeira.candidatar')}</h2>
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
