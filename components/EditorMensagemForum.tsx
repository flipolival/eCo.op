'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import { useLocale } from '@/lib/i18n'
import { urlImagemPermitida } from '@/lib/imagemForum'

const REGEX_IMAGEM_MD = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** Converte o texto guardado (com `![imagem](url)`) em HTML para mostrar no editor. */
function markdownParaHtml(texto: string): string {
  let html = ''
  let ultimoIndex = 0
  let match: RegExpExecArray | null
  REGEX_IMAGEM_MD.lastIndex = 0

  while ((match = REGEX_IMAGEM_MD.exec(texto)) !== null) {
    html += escapeHtml(texto.slice(ultimoIndex, match.index)).replace(/\n/g, '<br>')
    if (urlImagemPermitida(match[2])) {
      html += `<img src="${escapeHtml(match[2])}" alt="${escapeHtml(match[1] || 'imagem')}" style="max-width:100%;max-height:300px;border-radius:8px;display:block;margin:0.4rem 0;">`
    } else {
      // Imagem de fora da app: não se carrega, fica o texto.
      html += escapeHtml(match[0])
    }
    ultimoIndex = match.index + match[0].length
  }
  html += escapeHtml(texto.slice(ultimoIndex)).replace(/\n/g, '<br>')
  return html
}

/** Converte o conteúdo atual do editor (DOM) de volta para o texto guardado. */
function domParaTexto(container: Node): string {
  let resultado = ''
  container.childNodes.forEach((filho) => {
    if (filho.nodeType === Node.TEXT_NODE) {
      resultado += filho.textContent || ''
    } else if (filho.nodeName === 'IMG') {
      const img = filho as HTMLImageElement
      resultado += `![${img.alt || 'imagem'}](${img.getAttribute('src')})`
    } else if (filho.nodeName === 'BR') {
      resultado += '\n'
    } else if (filho.nodeName === 'DIV' || filho.nodeName === 'P') {
      if (resultado && !resultado.endsWith('\n')) resultado += '\n'
      resultado += domParaTexto(filho)
    } else {
      resultado += domParaTexto(filho)
    }
  })
  return resultado
}

/**
 * Caixa de texto para mensagens do fórum que mostra as imagens coladas ou
 * arrastadas diretamente dentro do próprio campo (em vez de um marcador de
 * texto ou uma pré-visualização à parte). O valor guardado continua a ser
 * texto simples com `![imagem](url)`, compatível com TextoComLinks.
 */
export default function EditorMensagemForum({
  value,
  onChange,
  placeholder,
  minHeight = 140,
  onErro,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  minHeight?: number
  onErro?: (mensagem: string) => void
}) {
  const { t } = useLocale()
  const ref = useRef<HTMLDivElement>(null)
  const ultimoValorSincronizado = useRef<string>('__nunca__')

  useEffect(() => {
    // Só reescreve o HTML quando o valor muda "por fora" (ex: o formulário
    // foi limpo depois de submeter) — nunca durante a digitação normal, para
    // não fazer o cursor saltar.
    if (value !== ultimoValorSincronizado.current && ref.current) {
      const textoAtual = domParaTexto(ref.current)
      if (value !== textoAtual) {
        ref.current.innerHTML = markdownParaHtml(value)
      }
      ultimoValorSincronizado.current = value
    }
  }, [value])

  function handleInput() {
    if (!ref.current) return
    const texto = domParaTexto(ref.current)
    ultimoValorSincronizado.current = texto
    onChange(texto)
  }

  async function inserirImagem(ficheiro: File) {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      onErro?.(t('forum.precisaSessaoImagens'))
      return
    }

    const resultado = await enviarAnexoForum(ficheiro, userData.user.id)
    if ('erro' in resultado) {
      onErro?.(resultado.erro)
      return
    }

    const img = document.createElement('img')
    img.src = resultado.url
    img.alt = 'imagem'
    img.style.cssText = 'max-width:100%;max-height:300px;border-radius:8px;display:block;margin:0.4rem 0;'

    const container = ref.current
    const selecao = window.getSelection()

    if (container && selecao && selecao.rangeCount > 0 && container.contains(selecao.anchorNode)) {
      const range = selecao.getRangeAt(0)
      range.deleteContents()
      range.insertNode(img)
      range.setStartAfter(img)
      range.collapse(true)
      selecao.removeAllRanges()
      selecao.addRange(range)
    } else {
      container?.appendChild(img)
    }

    handleInput()
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'))
    if (!item) return
    e.preventDefault()
    const ficheiro = item.getAsFile()
    if (ficheiro) inserirImagem(ficheiro)
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    const ficheiro = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'))
    if (!ficheiro) return
    e.preventDefault()
    inserirImagem(ficheiro)
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    if (Array.from(e.dataTransfer.items || []).some((i) => i.kind === 'file')) {
      e.preventDefault()
    }
  }

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onInput={handleInput}
      onPaste={handlePaste}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      data-placeholder={placeholder}
      className="editor-forum-imagens"
      style={{ minHeight }}
    />
  )
}
