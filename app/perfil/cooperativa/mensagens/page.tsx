'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import TextoComLinks from '@/components/TextoComLinks'
import { useLocale } from '@/lib/i18n'

type MensagemCooperativa = {
  id: string
  autor_id: string
  conteudo: string
  criado_em: string
}

export default function MensagensCooperativaPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [cooperativaId, setCooperativaId] = useState<string | null>(null)
  const [cooperativaNome, setCooperativaNome] = useState<string | null>(null)
  const [nomesPorUserId, setNomesPorUserId] = useState<Record<string, string>>({})
  const [mensagens, setMensagens] = useState<MensagemCooperativa[]>([])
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

      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_id, cooperativa_confirmada, cooperativa_nome')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (!perfil?.cooperativa_id || !perfil.cooperativa_confirmada) {
        setErro('Só membros confirmados de uma cooperativa têm acesso a este chat.')
        setLoading(false)
        return
      }

      setCooperativaId(perfil.cooperativa_id)
      setCooperativaNome(perfil.cooperativa_nome)

      const { data: membros } = await supabase
        .from('perfis')
        .select('user_id, nome_exibicao')
        .eq('cooperativa_id', perfil.cooperativa_id)
        .eq('cooperativa_confirmada', true)

      const nomes: Record<string, string> = {}
      for (const m of membros || []) nomes[m.user_id] = m.nome_exibicao
      setNomesPorUserId(nomes)

      const { data: lista } = await supabase
        .from('mensagens_cooperativa')
        .select('*')
        .eq('cooperativa_id', perfil.cooperativa_id)
        .order('criado_em', { ascending: true })

      setMensagens((lista as MensagemCooperativa[]) || [])
      setLoading(false)
    }
    carregar()
  }, [])

  useEffect(() => {
    fimDaListaRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens])

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !cooperativaId || !novaMensagem.trim()) return

    setAEnviar(true)
    setErro('')
    const supabase = createClient()

    const { data, error } = await supabase
      .from('mensagens_cooperativa')
      .insert({ cooperativa_id: cooperativaId, autor_id: userId, conteudo: novaMensagem.trim() })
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
        titulo: `${meuNome} escreveu à cooperativa ${cooperativaNome || ''}`,
        mensagem: novaMensagem.trim(),
        link: '/perfil/cooperativa/mensagens',
      })
    }

    setMensagens([...mensagens, data as MensagemCooperativa])
    setNovaMensagem('')
    setAEnviar(false)
  }

  if (loading) return <p>{t('perfil.aCarregar')}</p>

  return (
    <section className="forum-topico-detalhe">
      <div className="forum-header">
        <h1>{t('coopmsg.titulo')}{cooperativaNome ? ` — ${cooperativaNome}` : ''}</h1>
        <a href="/perfil/cooperativa" className="btn btn-secondary">{t('coopmsg.voltar')}</a>
      </div>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {cooperativaId && (
        <>
          <ul className="forum-lista-respostas" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
            {mensagens.length === 0 && <p className="empty-state">{t('coopmsg.aindaNaoHa')}</p>}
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
              {t('coopmsg.titulo')}
              <textarea
                value={novaMensagem}
                onChange={(e) => setNovaMensagem(e.target.value)}
                placeholder={t('coopmsg.placeholder')}
                rows={3}
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={aEnviar || !novaMensagem.trim()}>
              {aEnviar ? t('coopmsg.aEnviar') : t('coopmsg.enviar')}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
