'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import { juntarMensagens, useMensagensAoVivo } from '@/lib/useMensagensAoVivo'
import EditorMensagemForum from '@/components/EditorMensagemForum'
import SeletorAnexoForum from '@/components/SeletorAnexoForum'
import AnexoForum from '@/components/AnexoForum'
import TextoComLinks from '@/components/TextoComLinks'
import AvatarConversa from '@/components/AvatarConversa'
import MenuOpcoes from '@/components/MenuOpcoes'
import type { Mensagem } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { formatarData, formatarHora } from '@/lib/formatarData'
import {
  PREFERENCIA_VAZIA,
  carregarPreferencias,
  chaveConversa,
  guardarPreferencia,
  type PreferenciaConversa,
} from '@/lib/conversasPreferencias'

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function ConversaPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
  const params = useParams<{ userId: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const [outroNome, setOutroNome] = useState('Utilizador')
  const [outraFoto, setOutraFoto] = useState<string | null>(null)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [pref, setPref] = useState<PreferenciaConversa>(PREFERENCIA_VAZIA)
  const [novaMensagem, setNovaMensagem] = useState('')
  const [ficheiroAnexo, setFicheiroAnexo] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const [copiadoId, setCopiadoId] = useState<string | null>(null)
  const listaRef = useRef<HTMLUListElement>(null)

  const chave = chaveConversa('direta', params.userId)

  async function marcarComoLidas(meuId: string) {
    await createClient()
      .from('mensagens')
      .update({ lida: true })
      .eq('remetente_id', params.userId)
      .eq('destinatario_id', meuId)
      .eq('lida', false)
  }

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

    const [{ data: perfilOutro }, preferencias] = await Promise.all([
      supabase.from('perfis').select('nome_exibicao, foto_url').eq('user_id', params.userId).maybeSingle(),
      carregarPreferencias(supabase, userData.user.id),
    ])
    setOutroNome(perfilOutro?.nome_exibicao || t('prod.utilizador'))
    setOutraFoto(perfilOutro?.foto_url || null)
    const prefAtual = preferencias.get(chave) ?? PREFERENCIA_VAZIA
    setPref({ ...prefAtual, nao_lida: false })

    let consulta = supabase
      .from('mensagens')
      .select('*')
      .or(
        `and(remetente_id.eq.${userData.user.id},destinatario_id.eq.${params.userId}),and(remetente_id.eq.${params.userId},destinatario_id.eq.${userData.user.id})`
      )
      .order('criado_em', { ascending: true })
    // Conversa apagada só para mim: só as mensagens posteriores.
    if (prefAtual.limpa_ate) consulta = consulta.gt('criado_em', prefAtual.limpa_ate)
    const { data } = await consulta

    setMensagens((data as unknown as Mensagem[]) || [])
    setLoading(false)

    // Marca como lidas as mensagens que o outro utilizador nos enviou
    await marcarComoLidas(userData.user.id)

    // Abrir a conversa tira-lhe a marca manual de "não lida".
    if (prefAtual.nao_lida) {
      await supabase
        .from('conversas_preferencias')
        .update({ nao_lida: false })
        .eq('user_id', userData.user.id)
        .eq('chave', chave)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.userId])

  // Se a pessoa subiu para ler mensagens antigas, uma mensagem nova não a deve
  // arrastar para o fim (a não ser que a tenha escrito ela).
  const noFimRef = useRef(true)

  function aoRolar() {
    const lista = listaRef.current
    if (lista) noFimRef.current = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80
  }

  useEffect(() => {
    // Desce só a lista de mensagens (e não a página inteira) até à mais recente.
    const lista = listaRef.current
    const ultima = mensagens[mensagens.length - 1]
    if (lista && (noFimRef.current || ultima?.remetente_id === userId)) {
      lista.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' })
    }
  }, [mensagens, userId])

  // Mensagens novas na hora (Realtime) e, como reserva, a cada 20 s com o separador visível.
  const mensagensRef = useRef<Mensagem[]>([])
  useEffect(() => {
    mensagensRef.current = mensagens
  }, [mensagens])

  function daConversa(m: Mensagem): boolean {
    return (
      (m.remetente_id === params.userId && m.destinatario_id === userId) ||
      (m.remetente_id === userId && m.destinatario_id === params.userId)
    )
  }

  function receber(novas: Mensagem[]) {
    const minhas = novas.filter(daConversa)
    if (minhas.length === 0) return
    setMensagens((atuais) => juntarMensagens(atuais, minhas))
    // Com a conversa à vista, o que chega já conta como lido.
    if (userId && document.visibilityState === 'visible' && minhas.some((m) => m.destinatario_id === userId && !m.lida)) {
      void marcarComoLidas(userId)
    }
  }

  useMensagensAoVivo<Mensagem>({
    ativo: !!userId && userId !== params.userId && !loading,
    canal: `chat-direto-${userId}-${params.userId}`,
    tabela: 'mensagens',
    filtro: `destinatario_id=eq.${userId}`,
    buscarNovas: async () => {
      const ultima = mensagensRef.current[mensagensRef.current.length - 1]?.criado_em
      let consulta = createClient()
        .from('mensagens')
        .select('*')
        .or(
          `and(remetente_id.eq.${userId},destinatario_id.eq.${params.userId}),and(remetente_id.eq.${params.userId},destinatario_id.eq.${userId})`
        )
        .order('criado_em', { ascending: true })
        .limit(200)
      if (ultima) consulta = consulta.gt('criado_em', ultima)
      const { data } = await consulta
      return (data as unknown as Mensagem[]) || []
    },
    aoReceber: receber,
    // O outro leu as minhas mensagens: atualiza o "lida" sem recarregar.
    filtroAtualizacao: `remetente_id=eq.${userId}`,
    aoAtualizar: (linha) =>
      setMensagens((atuais) => atuais.map((m) => (m.id === linha.id ? { ...m, lida: linha.lida } : m))),
  })

  // Ao voltar ao separador, o que chegou entretanto passa a lido.
  useEffect(() => {
    if (!userId) return
    function aoVoltar() {
      if (document.visibilityState === 'visible') void marcarComoLidas(userId as string)
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, params.userId])

  async function alterarPref(alteracao: Partial<PreferenciaConversa>): Promise<boolean> {
    if (!userId) return false
    const antes = pref
    const depois = { ...pref, ...alteracao }
    setErro('')
    setPref(depois)
    const ok = await guardarPreferencia(createClient(), userId, chave, depois)
    if (!ok) {
      setPref(antes)
      setErro(t('msg.erroGuardar'))
    }
    return ok
  }

  async function apagarConversa() {
    if (!window.confirm(t('msg.confirmarApagar'))) return
    const ok = await alterarPref({ limpa_ate: new Date().toISOString(), arquivada: false, nao_lida: false, favorita: false })
    if (ok) router.push('/mensagens')
  }

  async function copiar(m: Mensagem) {
    try {
      await navigator.clipboard.writeText(m.conteudo)
      setCopiadoId(m.id)
      setTimeout(() => setCopiadoId((atual) => (atual === m.id ? null : atual)), 1500)
    } catch {
      // Sem permissão para a área de transferência: não há nada a fazer.
    }
  }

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

    setMensagens((atuais) => juntarMensagens(atuais, [data as unknown as Mensagem]))
    setNovaMensagem('')
    setFicheiroAnexo(null)
    setAEnviar(false)
    // Escrever na conversa traz-a de volta do arquivo.
    if (pref.arquivada) void alterarPref({ arquivada: false })
  }

  function rotuloDia(iso: string): string {
    const d = new Date(iso)
    const hoje = new Date()
    const ontem = new Date()
    ontem.setDate(hoje.getDate() - 1)
    if (ymd(d) === ymd(hoje)) return t('msg.hoje')
    if (ymd(d) === ymd(ontem)) return t('msg.ontem')
    return formatarData(d)
  }

  if (loading) return <p>{t('segmao.aCarregar')}</p>

  const opcoes = [
    pref.favorita
      ? { rotulo: t('msg.desfavoritar'), onClick: () => void alterarPref({ favorita: false }) }
      : { rotulo: t('msg.favoritar'), onClick: () => void alterarPref({ favorita: true }) },
    pref.arquivada
      ? { rotulo: t('msg.desarquivar'), onClick: () => void alterarPref({ arquivada: false }) }
      : { rotulo: t('msg.arquivar'), onClick: () => void alterarPref({ arquivada: true }) },
    {
      rotulo: t('msg.marcarNaoLida'),
      onClick: async () => {
        if (await alterarPref({ nao_lida: true })) router.push('/mensagens')
      },
    },
    { rotulo: t('msg.verPerfil'), onClick: () => router.push(`/utilizadores/${params.userId}`) },
    { rotulo: t('msg.apagarConversa'), onClick: () => void apagarConversa(), perigo: true },
  ]

  return (
    <section className="msg-pagina msg-conversa">
      <header className="msg-conversa-cabecalho">
        <Link href="/mensagens" className="msg-icone-btn" aria-label={t('msg.voltarMensagens')} title={t('msg.voltarMensagens')}>
          <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
        <Link href={`/utilizadores/${params.userId}`} className="msg-conversa-pessoa">
          <AvatarConversa nome={outroNome} fotoUrl={outraFoto} tamanho={44} />
          <h1>{outroNome}</h1>
        </Link>
        <button
          type="button"
          className={`msg-icone-btn${pref.favorita ? ' msg-icone-btn--ativo' : ''}`}
          onClick={() => void alterarPref({ favorita: !pref.favorita })}
          aria-pressed={pref.favorita}
          aria-label={pref.favorita ? t('msg.desfavoritar') : t('msg.favoritar')}
          title={pref.favorita ? t('msg.desfavoritar') : t('msg.favoritar')}
        >
          <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill={pref.favorita ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.6l6.1-.8z" />
          </svg>
        </button>
        <MenuOpcoes opcoes={opcoes} rotuloAria={t('msg.opcoes')} />
      </header>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <ul className="msg-conversa-lista" ref={listaRef} onScroll={aoRolar}>
        {mensagens.length === 0 && <li className="empty-state">{t('msg.aindaNaoHa')}</li>}
        {mensagens.map((m, i) => {
          const enviadaPorMim = m.remetente_id === userId
          const novoDia = i === 0 || ymd(new Date(m.criado_em)) !== ymd(new Date(mensagens[i - 1].criado_em))
          return (
            <li key={m.id} className="msg-linha">
              {novoDia && <div className="msg-dia">{rotuloDia(m.criado_em)}</div>}
              <div className={`msg-bolha ${enviadaPorMim ? 'msg-bolha--minha' : 'msg-bolha--outra'}`}>
                {m.conteudo && <TextoComLinks texto={m.conteudo} />}
                <AnexoForum url={m.anexo_url} nome={m.anexo_nome} tipo={m.anexo_tipo} />
                <span className="msg-bolha-meta">
                  {formatarHora(m.criado_em, idioma)}
                  {enviadaPorMim && (
                    <span className={m.lida ? 'msg-visto msg-visto--lida' : 'msg-visto'} title={m.lida ? t('msg.lidaPeloOutro') : t('msg.enviadaEstado')}>
                      {m.lida ? '✓✓' : '✓'}
                    </span>
                  )}
                  {m.conteudo && (
                    <button
                      type="button"
                      className="msg-bolha-copiar"
                      onClick={() => void copiar(m)}
                      aria-label={copiadoId === m.id ? t('msg.copiado') : t('msg.copiar')}
                      title={copiadoId === m.id ? t('msg.copiado') : t('msg.copiar')}
                    >
                      {copiadoId === m.id ? '✓' : '⧉'}
                    </button>
                  )}
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      <form onSubmit={handleEnviar} className="form msg-compositor">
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
