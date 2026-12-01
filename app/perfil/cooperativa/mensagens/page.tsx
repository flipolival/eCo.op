'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import TextoComLinks from '@/components/TextoComLinks'
import { useLocale } from '@/lib/i18n'
import { escolherCooperativa, listarCooperativasDoMembro } from '@/lib/cooperativasMembro'
import { formatarDataHora } from '@/lib/formatarData'
import { useRouter } from 'next/navigation'

type MensagemCooperativa = {
  id: string
  autor_id: string
  conteudo: string
  criado_em: string
}

export default function MensagensCooperativaPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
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
        router.push('/login')
        return
      }
      setUserId(userData.user.id)

      // Uma pessoa pode estar em várias cooperativas: ?cooperativa=ID escolhe qual.
      const minhas = await listarCooperativasDoMembro(supabase, userData.user.id)
      const escolhida = escolherCooperativa(minhas, new URLSearchParams(window.location.search).get('cooperativa'))

      if (!escolhida) {
        setErro('Só membros confirmados de uma cooperativa têm acesso a este chat.')
        setLoading(false)
        return
      }

      setCooperativaId(escolhida.id)
      setCooperativaNome(escolhida.nome)

      const { data: membrosLinhas } = await supabase
        .from('cooperativa_membros')
        .select('user_id, perfis(nome_exibicao)')
        .eq('cooperativa_id', escolhida.id)
      const membros = ((membrosLinhas || []) as unknown as { user_id: string; perfis: { nome_exibicao: string } | { nome_exibicao: string }[] | null }[]).map((m) => ({
        user_id: m.user_id,
        nome_exibicao: (Array.isArray(m.perfis) ? m.perfis[0]?.nome_exibicao : m.perfis?.nome_exibicao) || '',
      }))

      const nomes: Record<string, string> = {}
      for (const m of membros || []) nomes[m.user_id] = m.nome_exibicao
      setNomesPorUserId(nomes)

      const { data: lista } = await supabase
        .from('mensagens_cooperativa')
        .select('*')
        .eq('cooperativa_id', escolhida.id)
        .order('criado_em', { ascending: true })

      setMensagens((lista as MensagemCooperativa[]) || [])
      setLoading(false)
    }
    carregar()
  }, [router])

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
                    {nomesPorUserId[m.autor_id] || t('prod.utilizador')}
                  </p>
                  <TextoComLinks texto={m.conteudo} />
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: 'var(--texto-suave)' }}>
                    {formatarDataHora(m.criado_em, idioma)}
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
