'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import ChatGrupo, { type MembroChat, type MensagemGrupo } from '@/components/ChatGrupo'
import { useLocale } from '@/lib/i18n'
import { listarMembrosComunidade, obterComunidade } from '@/lib/comunidades'

type MensagemComunidade = MensagemGrupo

export default function MensagensComunidadePage() {
  const router = useRouter()
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [comunidadeNome, setComunidadeNome] = useState<string | null>(null)
  const [comunidadeFoto, setComunidadeFoto] = useState<string | null>(null)
  const [membrosPorUserId, setMembrosPorUserId] = useState<Record<string, MembroChat>>({})
  const [mensagens, setMensagens] = useState<MensagemComunidade[]>([])
  const [novaMensagem, setNovaMensagem] = useState('')
  const [ficheiroAnexo, setFicheiroAnexo] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.push('/login')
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
      setComunidadeFoto(comunidade.foto_url || null)

      const membros = await listarMembrosComunidade(supabase, params.id)
      const mapa: Record<string, MembroChat> = {}
      for (const m of membros) mapa[m.user_id] = { nome: m.nome_exibicao, foto_url: m.foto_url }
      setMembrosPorUserId(mapa)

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
      .from('mensagens_comunidade')
      .insert({ comunidade_id: params.id, autor_id: userId, conteudo: novaMensagem.trim(),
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

    const meuNome = membrosPorUserId[userId]?.nome || 'alguém'
    for (const destinatarioId of Object.keys(membrosPorUserId)) {
      if (destinatarioId === userId) continue
      enviarNotificacao({
        userId: destinatarioId,
        tipo: 'nova_mensagem',
        titulo: `${meuNome} escreveu à comunidade ${comunidadeNome || ''}`,
        mensagem: novaMensagem.trim() || (anexo ? `Enviou um anexo: ${anexo.nome}` : ''),
        link: `/comunidades/${params.id}/mensagens`,
      })
    }

    setMensagens([...mensagens, data as MensagemComunidade])
    setNovaMensagem('')
    setFicheiroAnexo(null)
    setAEnviar(false)
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>

  if (!comunidadeNome) {
    return (
      <section className="msg-pagina">
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </section>
    )
  }

  return (
    <ChatGrupo
      nomeGrupo={comunidadeNome}
      fotoGrupo={comunidadeFoto}
      etiqueta={t('comumsg.titulo')}
      hrefGrupo={`/comunidades/${params.id}`}
      userId={userId}
      mensagens={mensagens}
      membros={membrosPorUserId}
      novaMensagem={novaMensagem}
      onNovaMensagem={setNovaMensagem}
      onFicheiro={setFicheiroAnexo}
      temAnexo={!!ficheiroAnexo}
      onEnviar={handleEnviar}
      aEnviar={aEnviar}
      erro={erro}
      onErro={setErro}
      textoVazio={t('comumsg.aindaNaoHa')}
      placeholder={t('comumsg.placeholder')}
      textoEnviar={t('comumsg.enviar')}
      textoAEnviar={t('comumsg.aEnviar')}
    />
  )
}
