'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/lib/i18n'
import T from '@/components/T'
import type { ForumCategoria } from '@/lib/supabase'
import Link from 'next/link'
import FiltroExclusivo from './FiltroExclusivo'

const DEBOUNCE_MS = 500

export default function FiltroForum({
  categorias,
  categoriaId,
  pesquisa,
  dataInicio,
  dataFim,
}: {
  categorias: ForumCategoria[]
  categoriaId: string
  pesquisa: string
  dataInicio: string
  dataFim: string
}) {
  const { t } = useLocale()
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function aplicarFiltros() {
    if (!formRef.current) return
    const dados = new FormData(formRef.current)
    const params = new URLSearchParams()
    for (const campo of ['pesquisa', 'categoria', 'data_inicio', 'data_fim']) {
      const valor = (dados.get(campo) as string)?.trim()
      if (valor) params.set(campo, valor)
    }
    const comunidade = new URLSearchParams(window.location.search).get('comunidade')
    if (comunidade) params.set('comunidade', comunidade)
    const cooperativa = new URLSearchParams(window.location.search).get('cooperativa')
    if (cooperativa) params.set('cooperativa', cooperativa)
    const query = params.toString()
    router.push(query ? `/forum?${query}` : '/forum')
  }

  function aplicarComDebounce() {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(aplicarFiltros, DEBOUNCE_MS)
  }

  return (
    <form
      ref={formRef}
      className="form"
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '1rem' }}
      onSubmit={(e) => e.preventDefault()}
    >
      <label style={{ flex: '2 1 260px' }}>
        <T k="forum.pesquisar" />
        <input
          type="text"
          name="pesquisa"
          defaultValue={pesquisa}
          placeholder={t('ph.exFiltroForum')}
          onChange={aplicarComDebounce}
        />
      </label>
      <label style={{ flex: '1 1 200px' }}>
        <T k="forum.categoria" />
        <select name="categoria" defaultValue={categoriaId} onChange={aplicarFiltros}>
          <option value="">{t('forum.todasCategorias')}</option>
          {categorias.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.nome}</option>
          ))}
        </select>
      </label>
      <FiltroExclusivo />
      <div style={{ display: 'flex', gap: '1rem', flex: '1 1 340px' }}>
        <label style={{ flex: '1 1 160px' }}>
          <T k="forum.de" />
          <input type="date" name="data_inicio" defaultValue={dataInicio} onChange={aplicarFiltros} />
        </label>
        <label style={{ flex: '1 1 160px' }}>
          <T k="forum.ate" />
          <input type="date" name="data_fim" defaultValue={dataFim} onChange={aplicarFiltros} />
        </label>
      </div>
      {(categoriaId || pesquisa || dataInicio || dataFim) && (
        <Link href="/forum" className="btn btn-secondary"><T k="forum.limparFiltros" /></Link>
      )}
    </form>
  )
}
