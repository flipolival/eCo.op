'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import EditorMensagemForum from '@/components/EditorMensagemForum'
import SeletorAnexoForum from '@/components/SeletorAnexoForum'
import AnexoForum from '@/components/AnexoForum'
import TextoComLinks from '@/components/TextoComLinks'
import type { Mensagem } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { formatarDataHora } from '@/lib/formatarData'

export default function ConversaPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
  const params = useParams<{ userId: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [outroNome, setOutroNome] = useState('Utilizador')
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [novaMensagem, setNovaMensagem] = useState('')
  const [ficheiroAnexo, setFicheiroAnexo] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const fimDaListaRef = useRef<HTMLDivElement>(null)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      router.push('/login')
      return
    }
    setUserId(userData.user.id)

    if (userData.user.id === params.userId) {
      setErro('Não podes enviar mensagens a ti próprio.')
      setLoading(false)
      return
    }

    const { data: perfilOutro } = await supabase
      .from('perfis')
      .select('nome_exibicao')
      .eq('user_id', params.userId)
      .maybeSingle()
    setOutroNome(perfilOutro?.nome_exibicao || t('prod.utilizador'))

    const { data } = await supabase
      .from('mensagens')
      .select('*')
      .or(
        `and(remetente_id.eq.${userData.user.id},destinatario_id.eq.${params.userId}),and(remetente_id.eq.${params.userId},destinatario_id.eq.${userData.user.id})`
      )
      .order('criado_em', { ascending: true })

    setMensagens((data as unknown as Mensagem[]) || [])
    setLoading(false)

    // Marca como lidas as mensagens que o outro utilizador nos enviou
    await supabase
      .from('mensagens')
      .update({ lida: true })
      .eq('remetente_id', params.userId)
      .eq('destinatario_id', userData.user.id)
      .eq('lida', false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.userId])

  useEffect(() => {
    fimDaListaRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens])

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || (!novaMensagem.trim() && !ficheiroAnexo)) return

    setAEnviar(true)
    setErro('')
    const supabase = createClient()

    let anexo: { url: string; nome: string; tipo: string } | null = null
    if (ficheiroAnexo) {
      const resultado = await enviarAnexoForum(ficheiroAnexo, userId)
      if ('erro' in resultado) {
        setErro(resultado.erro)
        setAEnviar(false)
        return
      }
      anexo = resultado
    }

    const { data, error } = await supabase
      .from('mensagens')
      .insert({
        remetente_id: userId,
        destinatario_id: params.userId,
        conteudo: novaMensagem.trim(),
        anexo_url: anexo?.url || null,
        anexo_nome: anexo?.nome || null,
        anexo_tipo: anexo?.tipo || null,
      })
      .select('*')
      .single()

    if (error) {
      setErro(error.message)
      setAEnviar(false)
      return
    }

    const { data: perfilRemetente } = await supabase
      .from('perfis')
      .select('nome_exibicao')
      .eq('user_id', userId)
      .maybeSingle()

    await enviarNotificacao({
      userId: params.userId,
      tipo: 'nova_mensagem',
      titulo: `Nova mensagem de ${perfilRemetente?.nome_exibicao || 'alguém'}`,
      mensagem: novaMensagem.trim() || (anexo ? `Enviou um anexo: ${anexo.nome}` : ''),
      link: `/mensagens/${userId}`,
    })

    setMensagens([...mensagens, data as unknown as Mensagem])
    setNovaMensagem('')
    setFicheiroAnexo(null)
    setAEnviar(false)
  }

  if (loading) return <p>{t('segmao.aCarregar')}</p>

  return (
    <section className="forum-topico-detalhe">
      <div className="forum-header">
        <h1>{t('msg.conversaCom')} {outroNome}</h1>
      </div>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <ul className="forum-lista-respostas" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
        {mensagens.length === 0 && <p className="empty-state">{t('msg.aindaNaoHa')}</p>}
        {mensagens.map((m) => {
          const enviadaPorMim = m.remetente_id === userId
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
              {m.conteudo && <TextoComLinks texto={m.conteudo} />}
              <AnexoForum url={m.anexo_url} nome={m.anexo_nome} tipo={m.anexo_tipo} />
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
          {t('forum.mensagem')}
          <EditorMensagemForum
            value={novaMensagem}
            onChange={setNovaMensagem}
            placeholder={t('msg.placeholderMensagem')}
            minHeight={90}
            onErro={setErro}
          />
        </label>
        <SeletorAnexoForum onFicheiro={setFicheiroAnexo} />
        <button type="submit" className="btn btn-primary" disabled={aEnviar}>
          {aEnviar ? t('msg.aEnviar') : t('msg.enviar')}
        </button>
      </form>
    </section>
  )
}
