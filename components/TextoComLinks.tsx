import type { ReactNode } from 'react'
import { urlImagemPermitida } from '@/lib/imagemForum'

const REGEX_URL = /(https?:\/\/[^\s]+)/g
const REGEX_IMAGEM_OU_URL = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)/g

/**
 * Mostra um bloco de texto simples (mensagens do fórum). Transforma:
 * - `![nome](url)` (inserido automaticamente ao colar uma imagem) numa
 *   imagem embutida no corpo da mensagem;
 * - qualquer outra URL numa hiperligação clicável.
 * O resto do texto continua a ser tratado como texto simples, sem
 * interpretar HTML.
 */
export default function TextoComLinks({ texto, className }: { texto: string; className?: string }) {
  const nos: ReactNode[] = []
  let ultimoIndex = 0
  let chave = 0
  let match: RegExpExecArray | null

  // Instância própria por render: evita mutar o regex partilhado a nível
  // de módulo (lastIndex), que não é seguro entre renders concorrentes.
  const regexImagemOuUrl = new RegExp(REGEX_IMAGEM_OU_URL)
  while ((match = regexImagemOuUrl.exec(texto)) !== null) {
    if (match.index > ultimoIndex) {
      nos.push(<span key={chave++}>{texto.slice(ultimoIndex, match.index)}</span>)
    }

    if (match[2] && urlImagemPermitida(match[2])) {
      // ![nome](url) — imagem embutida (só do armazenamento da app)
      nos.push(
        // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
        <img
          key={chave++}
          src={match[2]}
          alt={match[1] || 'imagem'}
          style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '8px', display: 'block', margin: '0.5rem 0' }}
        />
      )
    } else {
      // URL simples (ou imagem de fora da app: mostra-se como ligação, sem a carregar)
      const destino = match[3] || match[2]
      nos.push(
        <a key={chave++} href={destino} target="_blank" rel="noopener noreferrer nofollow ugc">
          {destino}
        </a>
      )
    }

    ultimoIndex = match.index + match[0].length
  }

  if (ultimoIndex < texto.length) {
    nos.push(<span key={chave++}>{texto.slice(ultimoIndex)}</span>)
  }

  return (
    <div className={className} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {nos}
    </div>
  )
}
