'use client'

import { useEffect, useRef, useState } from 'react'

export type OpcaoMenu = {
  rotulo: string
  onClick: () => void
  /** Ação destrutiva (aparece a vermelho). */
  perigo?: boolean
}

/** Botão "⋮" que abre uma lista de ações; fecha com Esc, com um clique fora ou ao escolher uma. */
export default function MenuOpcoes({ opcoes, rotuloAria }: { opcoes: OpcaoMenu[]; rotuloAria: string }) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    function fora(e: MouseEvent | TouchEvent) {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false)
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('touchstart', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('touchstart', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <div className="msg-menu" ref={raiz}>
      <button
        type="button"
        className="msg-icone-btn"
        aria-label={rotuloAria}
        title={rotuloAria}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <svg viewBox="0 0 24 24" width="1.2em" height="1.2em" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>
      {aberto && (
        <ul className="msg-menu-lista" role="menu">
          {opcoes.map((o) => (
            <li key={o.rotulo} role="none">
              <button
                type="button"
                role="menuitem"
                className={o.perigo ? 'msg-menu-perigo' : undefined}
                onClick={() => {
                  setAberto(false)
                  o.onClick()
                }}
              >
                {o.rotulo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
