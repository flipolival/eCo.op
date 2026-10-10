'use client'

import { useEffect, useRef, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import type { TipoProduto } from '@/lib/categorias'

type TermoPopular = { termo: string; contagem: number }

export default function PesquisaProdutos({
  valorInicial,
  onAlterar,
  tipo,
}: {
  valorInicial: string
  onAlterar?: () => void
  tipo?: TipoProduto
}) {
  const { t } = useLocale()
  const placeholder =
    tipo === 'servicos'
      ? t('produtos.pesquisarPlaceholderServicos')
      : tipo === 'segunda-mao'
      ? t('produtos.pesquisarPlaceholderSegundaMao')
      : t('produtos.pesquisarPlaceholder')
  const [valor, setValor] = useState(valorInicial)
  const [sugestoes, setSugestoes] = useState<string[]>([])
  const [populares, setPopulares] = useState<TermoPopular[]>([])
  const [aberto, setAberto] = useState(false)
  const [indiceAtivo, setIndiceAtivo] = useState(-1)

  const containerRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const montadoRef = useRef(false)

  // Aplica o filtro automaticamente (com debounce) à medida que o
  // utilizador escreve, sem precisar de premir Enter ou um botão.
  useEffect(() => {
    if (!montadoRef.current) {
      montadoRef.current = true
      return
    }
    if (!onAlterar) return
    const temporizador = setTimeout(onAlterar, 500)
    return () => clearTimeout(temporizador)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor])

  // Carrega os "mais procurados" uma vez (mostrados quando o campo está vazio/focado)
  useEffect(() => {
    fetch(`/api/pesquisas?tipo=${tipo ?? 'produtos'}`)
      .then((r) => r.json())
      .then((d) => setPopulares(d.populares || []))
      .catch(() => setPopulares([]))
  }, [tipo])

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    function aoClicarFora(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false)
      }
    }
    document.addEventListener('mousedown', aoClicarFora)
    return () => document.removeEventListener('mousedown', aoClicarFora)
  }, [])

  // Sugestões de autocompletar, com debounce, à medida que o utilizador escreve
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!valor.trim()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clears stale suggestions when the field becomes empty
      setSugestoes([])
      return
    }

    debounceRef.current = setTimeout(() => {
      fetch(`/api/pesquisas?q=${encodeURIComponent(valor.trim())}&limit=8&tipo=${tipo ?? 'produtos'}`)
        .then((r) => r.json())
        .then((d) => setSugestoes(d.sugestoes || []))
        .catch(() => setSugestoes([]))
    }, 250)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [valor, tipo])

  function registarPesquisa(termo: string) {
    if (!termo.trim()) return
    // keepalive: garante que o pedido chega a completar-se mesmo que a página
    // esteja a navegar (o formulário de pesquisa recarrega a página logo a
    // seguir a este submit) — sem isto o browser cancela o fetch a meio.
    fetch('/api/pesquisas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ termo, tipo: tipo ?? 'produtos' }),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) console.error('Falha ao registar pesquisa:', r.status)
      })
      .catch((err) => console.error('Falha ao registar pesquisa:', err))
  }

  function submeter(termo: string) {
    setValor(termo)
    setAberto(false)
    registarPesquisa(termo)
    // Espera o valor do input atualizar antes de submeter o formulário
    requestAnimationFrame(() => formRef.current?.requestSubmit())
  }

  function aoSubmeter() {
    registarPesquisa(valor)
  }

  const listaVisivel = valor.trim() ? sugestoes : populares.map((p) => p.termo)
  const aMostrarPopulares = !valor.trim() && populares.length > 0

  return (
    <div ref={containerRef} style={{ position: 'relative', flex: '2 1 260px' }}>
      <label htmlFor="campo-pesquisa">{t('produtos.pesquisar')}</label>
      <div style={{ display: 'flex', gap: '0.4rem' }}>
        <input
          id="campo-pesquisa"
          type="text"
          name="pesquisa"
          autoComplete="off"
          value={valor}
          placeholder={placeholder}
          style={{ flex: 1 }}
          onChange={(e) => {
            setValor(e.target.value)
            setIndiceAtivo(-1)
            setAberto(true)
          }}
          onFocus={() => setAberto(true)}
          onKeyDown={(e) => {
            if (!aberto || listaVisivel.length === 0) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setIndiceAtivo((i) => (i + 1) % listaVisivel.length)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setIndiceAtivo((i) => (i <= 0 ? listaVisivel.length - 1 : i - 1))
            } else if (e.key === 'Enter' && indiceAtivo >= 0) {
              e.preventDefault()
              submeter(listaVisivel[indiceAtivo])
            } else if (e.key === 'Escape') {
              setAberto(false)
            }
          }}
        />
      </div>

      {aberto && listaVisivel.length > 0 && (
        <div
          className="dropdown-sugestoes"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 20,
            background: 'var(--bg-card, #fff)',
            border: '1px solid var(--border-color, #ddd)',
            borderRadius: '0.5rem',
            marginTop: '0.25rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            overflow: 'hidden',
          }}
        >
          {aMostrarPopulares && (
            <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem', opacity: 0.65 }}>
              {t('produtos.maisProcurados')}
            </div>
          )}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {listaVisivel.map((termo, i) => (
              <li key={`${termo}-${i}`}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => submeter(termo)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '0.5rem 0.75rem',
                    border: 'none',
                    background: i === indiceAtivo ? 'var(--bg-hover, rgba(0,0,0,0.06))' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  {aMostrarPopulares ? `🔥 ${termo}` : termo}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Garante que o valor pesquisado fica registado quando o form é submetido pelo botão "Filtrar" */}
      <FormListener formRef={formRef} onSubmit={aoSubmeter} />
    </div>
  )
}

// Liga-se ao <form> ancestral para saber quando é submetido (ex: clique no botão "Filtrar"),
// já que o próprio input está fora do controlo direto do form pai.
function FormListener({
  formRef,
  onSubmit,
}: {
  formRef: React.RefObject<HTMLFormElement | null>
  onSubmit: () => void
}) {
  useEffect(() => {
    const form = document.querySelector('form.form') as HTMLFormElement | null
    if (form) {
      formRef.current = form
      const handler = () => onSubmit()
      form.addEventListener('submit', handler)
      return () => form.removeEventListener('submit', handler)
    }
  }, [formRef, onSubmit])
  return null
}
