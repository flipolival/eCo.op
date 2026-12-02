'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import TextoComLinks from '@/components/TextoComLinks'
import AvatarConversa from '@/components/AvatarConversa'
import EditorMensagemForum from '@/components/EditorMensagemForum'
import SeletorAnexoForum from '@/components/SeletorAnexoForum'
import AnexoForum from '@/components/AnexoForum'
import { useLocale } from '@/lib/i18n'
import { formatarData, formatarHora } from '@/lib/formatarData'

export type MensagemGrupo = {
  id: string
  autor_id: string
  conteudo: string
  criado_em: string
  anexo_url?: string | null
  anexo_nome?: string | null
  anexo_tipo?: string | null
}

export type MembroChat = { nome: string; foto_url: string | null }

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Chat de grupo (cooperativa ou comunidade) com o mesmo visual das mensagens
 * diretas: cabeçalho com avatar, bolhas, separadores de dia e o mesmo editor.
 * Nas mensagens dos outros mostra o avatar e o nome de quem escreveu.
 */
export default function ChatGrupo({
  nomeGrupo,
  fotoGrupo,
  etiqueta,
  hrefGrupo,
  userId,
  mensagens,
  membros,
  novaMensagem,
  onNovaMensagem,
  onFicheiro,
  temAnexo,
  onEnviar,
  aEnviar,
  erro,
  onErro,
  textoVazio,
  placeholder,
  textoEnviar,
  textoAEnviar,
}: {
  nomeGrupo: string
  fotoGrupo: string | null
  /** Pequeno texto por baixo do nome (ex.: "Mensagem à cooperativa"). */
  etiqueta: string
  /** Página do grupo, para onde leva o toque no cabeçalho. */
  hrefGrupo: string
  userId: string | null
  mensagens: MensagemGrupo[]
  membros: Record<string, MembroChat>
  novaMensagem: string
  onNovaMensagem: (v: string) => void
  onFicheiro: (ficheiro: File | null) => void
  /** Ficheiro já escolhido (permite enviar só o anexo, sem texto). */
  temAnexo: boolean
  onEnviar: (e: React.FormEvent) => void
  aEnviar: boolean
  erro: string
  onErro: (mensagem: string) => void
  textoVazio: string
  placeholder: string
  textoEnviar: string
  textoAEnviar: string
}) {
  const { t, idioma } = useLocale()
  const listaRef = useRef<HTMLUListElement>(null)

  // Se a pessoa subiu para ler mensagens antigas, uma mensagem nova não a deve
  // arrastar para o fim (a não ser que a tenha escrito ela).
  const noFimRef = useRef(true)

  function aoRolar() {
    const lista = listaRef.current
    if (lista) noFimRef.current = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80
  }

  useEffect(() => {
    // Desce só a lista (e não a página inteira) até à mensagem mais recente.
    const lista = listaRef.current
    const ultima = mensagens[mensagens.length - 1]
    if (lista && (noFimRef.current || ultima?.autor_id === userId)) {
      lista.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' })
    }
  }, [mensagens, userId])

  function rotuloDia(iso: string): string {
    const d = new Date(iso)
    const hoje = new Date()
    const ontem = new Date()
    ontem.setDate(hoje.getDate() - 1)
    if (ymd(d) === ymd(hoje)) return t('msg.hoje')
    if (ymd(d) === ymd(ontem)) return t('msg.ontem')
    return formatarData(d)
  }

  const semConteudo = !novaMensagem.trim() && !temAnexo

  return (
    <section className="msg-pagina msg-conversa">
      <header className="msg-conversa-cabecalho">
        <Link href="/mensagens" className="msg-icone-btn" aria-label={t('msg.voltarMensagens')} title={t('msg.voltarMensagens')}>
          <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
        <Link href={hrefGrupo} className="msg-conversa-pessoa">
          <AvatarConversa nome={nomeGrupo} fotoUrl={fotoGrupo} grupo tamanho={44} />
          <span className="msg-conversa-titulo">
            <h1>{nomeGrupo}</h1>
            <small>{etiqueta}</small>
          </span>
        </Link>
      </header>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <ul className="msg-conversa-lista" ref={listaRef} onScroll={aoRolar}>
        {mensagens.length === 0 && <li className="empty-state">{textoVazio}</li>}
        {mensagens.map((m, i) => {
          const enviadaPorMim = m.autor_id === userId
          const autor = membros[m.autor_id]
          const nomeAutor = autor?.nome || t('prod.utilizador')
          const anterior = i > 0 ? mensagens[i - 1] : null
          const novoDia = !anterior || ymd(new Date(m.criado_em)) !== ymd(new Date(anterior.criado_em))
          // Várias mensagens seguidas da mesma pessoa: só a primeira leva nome e avatar.
          const primeiraDaSequencia = novoDia || anterior?.autor_id !== m.autor_id

          return (
            <li key={m.id} className="msg-linha">
              {novoDia && <div className="msg-dia">{rotuloDia(m.criado_em)}</div>}
              <div className={`msg-linha-grupo${enviadaPorMim ? ' msg-linha-grupo--minha' : ''}`}>
                {!enviadaPorMim && (
                  <span className="msg-linha-grupo-avatar">
                    {primeiraDaSequencia && <AvatarConversa nome={nomeAutor} fotoUrl={autor?.foto_url} tamanho={32} />}
                  </span>
                )}
                <div className={`msg-bolha ${enviadaPorMim ? 'msg-bolha--minha' : 'msg-bolha--outra'}`}>
                  {!enviadaPorMim && primeiraDaSequencia && (
                    <Link href={`/utilizadores/${m.autor_id}`} className="msg-bolha-autor">
                      {nomeAutor}
                    </Link>
                  )}
                  {m.conteudo && <TextoComLinks texto={m.conteudo} />}
                  <AnexoForum url={m.anexo_url} nome={m.anexo_nome} tipo={m.anexo_tipo} />
                  <span className="msg-bolha-meta">{formatarHora(m.criado_em, idioma)}</span>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <form onSubmit={onEnviar} className="form msg-compositor">
        <label>
          {t('forum.mensagem')}
          <EditorMensagemForum
            value={novaMensagem}
            onChange={onNovaMensagem}
            placeholder={placeholder}
            minHeight={90}
            onErro={onErro}
          />
        </label>
        <SeletorAnexoForum onFicheiro={onFicheiro} />
        <button type="submit" className="btn btn-primary" disabled={aEnviar || semConteudo}>
          {aEnviar ? textoAEnviar : textoEnviar}
        </button>
      </form>
    </section>
  )
}
