'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import TextoComLinks from '@/components/TextoComLinks'
import { useLocale } from '@/lib/i18n'
import { listarMembrosComunidade, obterComunidade } from '@/lib/comunidades'

type MensagemComunidade = {
  id: string
  autor_id: string
  conteudo: string
  criado_em: string
}

export default function MensagensComunidadePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [comunidadeNome, setComunidadeNome] = useState<string | null>(null)
  const [nomesPorUserId, setNomesPorUserId] = useState<Record<string, string>>({})
  const [mensagens, setMensagens] = useState<MensagemComunidade[]>([])
  const [novaMensagem, setNovaMensagem] = useState('')
  const [loading, setLoading] = useState(true)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const fimDaListaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      setUserId(userData.user.id)

      const comunidade = await obterComunidade(supabase, params.id)
      if (!comunidade) {
        setErro(t('comumsg.semAcesso'))
        setLoading(false)
        return
      }
      setComunidadeNome(comunidade.nome)

      const membros = await listarMembrosComunidade(supabase, params.id)
      const nomes: Record<string, string> = {}
      for (const m of membros) nomes[m.user_id] = m.nome_exibicao
      setNomesPorUserId(nomes)

      const { data: lista } = await supabase
        .from('mensagens_comunidade')
        .select('*')
        .eq('comunidade_id', params.id)
        .order('criado_em', { ascending: true })

      setMensagens((lista as MensagemComunidade[]) || [])
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  useEffect(() => {
    fimDaListaRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens])

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !novaMensagem.trim()) return

    setAEnviar(true)
    setErro('')
    const supabase = createClient()

    const { data, error } = await supabase
      .from('mensagens_comunidade')
      .insert({ comunidade_id: params.id, autor_id: userId, conteudo: novaMensagem.trim() })
      .select('*')
      .single()

    if (error) {
      setErro(error.message)
      setAEnviar(false)
      return
    }

    const meuNome = nomesPorUserId[userId] || 'alguém'
    for (const destinatarioId of Object.keys(nomesPorUserId)) {
      if (destinatarioId === userId) continue
      enviarNotificacao({
        userId: destinatarioId,
        tipo: 'nova_mensagem',
        titulo: `${meuNome} escreveu à comunidade ${comunidadeNome || ''}`,
        mensagem: novaMensagem.trim(),
        link: `/comunidades/${params.id}/mensagens`,
      })
    }

    setMensagens([...mensagens, data as MensagemComunidade])
    setNovaMensagem('')
    setAEnviar(false)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  return (
    <section className="forum-topico-detalhe">
      <div className="forum-header">
        <h1>{t('comumsg.titulo')}{comunidadeNome ? ` — ${comunidadeNome}` : ''}</h1>
        <a href={`/comunidades/${params.id}`} className="btn btn-secondary">{t('comumsg.voltar')}</a>
      </div>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {comunidadeNome && (
        <>
          <ul className="forum-lista-respostas" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
            {mensagens.length === 0 && <p className="empty-state">{t('comumsg.aindaNaoHa')}</p>}
            {mensagens.map((m) => {
              const enviadaPorMim = m.autor_id === userId
              return (
                <li
                  key={m.id}
                  className="forum-resposta"
                  style={{
                    marginLeft: enviadaPorMim ? '2rem' : 0,
                    marginRight: enviadaPorMim ? 0 : '2rem',
                    background: enviadaPorMim ? 'var(--creme-escuro)' : undefined,
                  }}
                >
                  <p style={{ margin: '0 0 0.3rem', fontWeight: 600, fontSize: '0.85rem' }}>
                    {nomesPorUserId[m.autor_id] || 'Utilizador'}
                  </p>
                  <TextoComLinks texto={m.conteudo} />
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: 'var(--texto-suave)' }}>
                    {new Date(m.criado_em).toLocaleString('pt-PT')}
                  </p>
                </li>
              )
            })}
            <div ref={fimDaListaRef} />
          </ul>

          <form onSubmit={handleEnviar} className="form" style={{ marginTop: '1rem' }}>
            <label>
              {t('comumsg.titulo')}
              <textarea
                value={novaMensagem}
                onChange={(e) => setNovaMensagem(e.target.value)}
                placeholder={t('comumsg.placeholder')}
                rows={3}
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={aEnviar || !novaMensagem.trim()}>
              {aEnviar ? t('comumsg.aEnviar') : t('comumsg.enviar')}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
