'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale } from '@/lib/i18n'

const TAMANHO_CAIXA = 220 // px, tamanho da área de recorte visível no ecrã
const TAMANHO_SAIDA = 500 // px, tamanho final da imagem exportada

type Props = {
  ficheiro: File
  onConfirmar: (ficheiroFinal: File) => void
  onCancelar: () => void
}

export default function RecortarFoto({ ficheiro, onConfirmar, onCancelar }: Props) {
  const { t } = useLocale()
  const [imagem, setImagem] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [posicao, setPosicao] = useState({ x: 0, y: 0 })
  const arrastoRef = useRef<{ ativo: boolean; inicioX: number; inicioY: number; posInicial: { x: number; y: number } }>({
    ativo: false,
    inicioX: 0,
    inicioY: 0,
    posInicial: { x: 0, y: 0 },
  })
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(ficheiro)
    const img = new Image()
    img.onload = () => {
      setImagem(img)
      setPosicao({ x: 0, y: 0 })
      setZoom(1)
    }
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [ficheiro])

  // Escala mínima: a imagem tem sempre de cobrir a caixa toda.
  function escalaBase(img: HTMLImageElement) {
    return TAMANHO_CAIXA / Math.min(img.width, img.height)
  }

  function desenhar() {
    const canvas = canvasRef.current
    if (!canvas || !imagem) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = TAMANHO_CAIXA
    canvas.height = TAMANHO_CAIXA
    ctx.clearRect(0, 0, TAMANHO_CAIXA, TAMANHO_CAIXA)

    const escala = escalaBase(imagem) * zoom
    const larguraDesenhada = imagem.width * escala
    const alturaDesenhada = imagem.height * escala

    const x = (TAMANHO_CAIXA - larguraDesenhada) / 2 + posicao.x
    const y = (TAMANHO_CAIXA - alturaDesenhada) / 2 + posicao.y

    ctx.drawImage(imagem, x, y, larguraDesenhada, alturaDesenhada)
  }

  useEffect(() => {
    desenhar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagem, zoom, posicao])

  function limitarPosicao(nova: { x: number; y: number }, zoomAtual: number) {
    if (!imagem) return nova
    const escala = escalaBase(imagem) * zoomAtual
    const larguraDesenhada = imagem.width * escala
    const alturaDesenhada = imagem.height * escala
    const margemX = Math.max(0, (larguraDesenhada - TAMANHO_CAIXA) / 2)
    const margemY = Math.max(0, (alturaDesenhada - TAMANHO_CAIXA) / 2)
    return {
      x: Math.min(margemX, Math.max(-margemX, nova.x)),
      y: Math.min(margemY, Math.max(-margemY, nova.y)),
    }
  }

  function aoIniciarArrasto(clienteX: number, clienteY: number) {
    arrastoRef.current = { ativo: true, inicioX: clienteX, inicioY: clienteY, posInicial: posicao }
  }
  function aoMoverArrasto(clienteX: number, clienteY: number) {
    if (!arrastoRef.current.ativo) return
    const dx = clienteX - arrastoRef.current.inicioX
    const dy = clienteY - arrastoRef.current.inicioY
    setPosicao(limitarPosicao({ x: arrastoRef.current.posInicial.x + dx, y: arrastoRef.current.posInicial.y + dy }, zoom))
  }
  function aoTerminarArrasto() {
    arrastoRef.current.ativo = false
  }

  function aoMudarZoom(novoZoom: number) {
    setZoom(novoZoom)
    setPosicao((p) => limitarPosicao(p, novoZoom))
  }

  function confirmar() {
    if (!imagem) return
    const canvasFinal = document.createElement('canvas')
    canvasFinal.width = TAMANHO_SAIDA
    canvasFinal.height = TAMANHO_SAIDA
    const ctx = canvasFinal.getContext('2d')
    if (!ctx) return

    const fator = TAMANHO_SAIDA / TAMANHO_CAIXA
    const escala = escalaBase(imagem) * zoom * fator
    const larguraDesenhada = imagem.width * escala
    const alturaDesenhada = imagem.height * escala
    const x = (TAMANHO_SAIDA - larguraDesenhada) / 2 + posicao.x * fator
    const y = (TAMANHO_SAIDA - alturaDesenhada) / 2 + posicao.y * fator

    ctx.drawImage(imagem, x, y, larguraDesenhada, alturaDesenhada)

    canvasFinal.toBlob(
      (blob) => {
        if (!blob) return
        const nomeBase = ficheiro.name.replace(/\.[^.]+$/, '')
        onConfirmar(new File([blob], `${nomeBase}.jpg`, { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.85
    )
  }

  return (
    <div style={{ border: '1px solid var(--borda)', borderRadius: '0.6rem', padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem' }}>
      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--texto-suave)' }}>{t('crop.instrucoes')}</p>
      <canvas
        ref={canvasRef}
        style={{ borderRadius: '50%', cursor: 'grab', touchAction: 'none', background: '#eee' }}
        onMouseDown={(e) => aoIniciarArrasto(e.clientX, e.clientY)}
        onMouseMove={(e) => aoMoverArrasto(e.clientX, e.clientY)}
        onMouseUp={aoTerminarArrasto}
        onMouseLeave={aoTerminarArrasto}
        onTouchStart={(e) => aoIniciarArrasto(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => aoMoverArrasto(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={aoTerminarArrasto}
      />
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', maxWidth: TAMANHO_CAIXA }}>
        🔍
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={zoom}
          onChange={(e) => aoMudarZoom(parseFloat(e.target.value))}
          style={{ flex: 1 }}
        />
      </label>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="button" className="btn btn-primary" onClick={confirmar}>{t('crop.usarFoto')}</button>
        <button type="button" className="btn btn-secondary" onClick={onCancelar}>{t('crop.cancelar')}</button>
      </div>
    </div>
  )
}
