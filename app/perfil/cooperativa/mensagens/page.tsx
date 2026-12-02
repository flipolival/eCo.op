'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacaoGrupo } from '@/lib/notificacoes'
import { juntarMensagens, useMensagensAoVivo } from '@/lib/useMensagensAoVivo'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import ChatGrupo, { type MembroChat, type MensagemGrupo } from '@/components/ChatGrupo'
import { useLocale } from '@/lib/i18n'
import { escolherCooperativa, listarCooperativasDoMembro } from '@/lib/cooperativasMembro'
import { useRouter } from 'next/navigation'

type MensagemCooperativa = MensagemGrupo

export default function MensagensCooperativaPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [cooperativaId, setCooperativaId] = useState<string | null>(null)
  const [cooperativaNome, setCooperativaNome] = useState<string | null>(null)
  const [cooperativaFoto, setCooperativaFoto] = useState<string | null>(null)
  const [membrosPorUserId, setMembrosPorUserId] = useState<Record<string, MembroChat>>({})
  const [mensagens, setMensagens] = useState<MensagemCooperativa[]>([])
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
      setCooperativaFoto(escolhida.foto_url || null)

      const { data: membrosLinhas } = await supabase
        .from('cooperativa_membros')
        .select('user_id, perfis(nome_exibicao, foto_url)')
        .eq('cooperativa_id', escolhida.id)
      const membros = ((membrosLinhas || []) as unknown as { user_id: string; perfis: { nome_exibicao: string; foto_url: string | null } | { nome_exibicao: string; foto_url: string | null }[] | null }[]).map((m) => {
        const perfil = Array.isArray(m.perfis) ? m.perfis[0] : m.perfis
        return { user_id: m.user_id, nome: perfil?.nome_exibicao || '', foto_url: perfil?.foto_url || null }
      })

      const mapa: Record<string, MembroChat> = {}
      for (const m of membros) mapa[m.user_id] = { nome: m.nome, foto_url: m.foto_url }
      setMembrosPorUserId(mapa)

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

  // Mensagens novas na hora (Realtime) e, como reserva, a cada 20 s com o separador visível.
  const mensagensRef = useRef<MensagemCooperativa[]>([])
  useEffect(() => {
    mensagensRef.current = mensagens
  }, [mensagens])

  useMensagensAoVivo<MensagemCooperativa>({
    ativo: !!cooperativaId,
    canal: `chat-cooperativa-${cooperativaId}`,
    tabela: 'mensagens_cooperativa',
    filtro: `cooperativa_id=eq.${cooperativaId}`,
    buscarNovas: async () => {
      const ultima = mensagensRef.current[mensagensRef.current.length - 1]?.criado_em
      let consulta = createClient()
        .from('mensagens_cooperativa')
        .select('*')
        .eq('cooperativa_id', cooperativaId as string)
        .order('criado_em', { ascending: true })
        .limit(200)
      if (ultima) consulta = consulta.gt('criado_em', ultima)
      const { data } = await consulta
      return (data as MensagemCooperativa[]) || []
    },
    aoReceber: (novas) => setMensagens((atuais) => juntarMensagens(atuais, novas)),
  })

  async function handleEnviar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !cooperativaId || (!novaMensagem.trim() && !ficheiroAnexo)) return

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
      .from('mensagens_cooperativa')
      .insert({ cooperativa_id: cooperativaId, autor_id: userId, conteudo: novaMensagem.trim(),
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

    // Um único pedido: o servidor descobre os membros e monta o aviso a partir da mensagem.
    void enviarNotificacaoGrupo({ tipo: 'cooperativa', mensagemId: (data as MensagemCooperativa).id })

    setMensagens((atuais) => juntarMensagens(atuais, [data as MensagemCooperativa]))
    setNovaMensagem('')
    setFicheiroAnexo(null)
    setAEnviar(false)
  }

  if (loading) return <p>{t('perfil.aCarregar')}</p>

  if (!cooperativaId) {
    return (
      <section className="msg-pagina">
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </section>
    )
  }

  return (
    <ChatGrupo
      nomeGrupo={cooperativaNome || ''}
      fotoGrupo={cooperativaFoto}
      etiqueta={t('coopmsg.titulo')}
      hrefGrupo={`/cooperativas/${cooperativaId}`}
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
      textoVazio={t('coopmsg.aindaNaoHa')}
      placeholder={t('coopmsg.placeholder')}
      textoEnviar={t('coopmsg.enviar')}
      textoAEnviar={t('coopmsg.aEnviar')}
    />
  )
}
