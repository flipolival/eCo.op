'use client'

import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/lib/i18n'
import type { ForumCategoria } from '@/lib/supabase'
import { filtrarCategoriasPorTipo, type TipoProduto } from '@/lib/categorias'
import PesquisaProdutos from './PesquisaProdutos'
import FiltroExclusivo from './FiltroExclusivo'
import Link from 'next/link'

const DEBOUNCE_MS = 500

export default function FiltroMercado({
  categorias,
  categoriaId,
  localidade,
  pesquisa,
  precoMax,
  tipo,
}: {
  categorias: ForumCategoria[]
  categoriaId: string
  localidade: string
  pesquisa: string
  precoMax: string
  tipo: TipoProduto
}) {
  const categoriasExibidas = filtrarCategoriasPorTipo(categorias, tipo)
  const { t } = useLocale()
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function aplicarFiltros() {
    if (!formRef.current) return
    const dados = new FormData(formRef.current)
    const params = new URLSearchParams()
    // Mantém o separador atual (serviços / 2ª mão) ao pesquisar ou filtrar
    if (tipo !== 'produtos') params.set('tipo', tipo)
    for (const campo of ['pesquisa', 'categoria', 'localidade', 'preco_max']) {
      const valor = (dados.get(campo) as string)?.trim()
      if (valor) params.set(campo, valor)
    }
    const comunidade = new URLSearchParams(window.location.search).get('comunidade')
    if (comunidade) params.set('comunidade', comunidade)
    const cooperativa = new URLSearchParams(window.location.search).get('cooperativa')
    if (cooperativa) params.set('cooperativa', cooperativa)
    const query = params.toString()
    router.push(query ? `/produtos?${query}` : '/produtos')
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
      onSubmit={(e) => {
        e.preventDefault()
        aplicarFiltros()
      }}
    >
      <PesquisaProdutos valorInicial={pesquisa} onAlterar={aplicarComDebounce} tipo={tipo} />
      <label style={{ flex: '1 1 200px' }}>
        {t('produtos.categoria')}
        <select name="categoria" defaultValue={categoriaId} onChange={aplicarFiltros}>
          <option value="">{t('produtos.todasCategorias')}</option>
          {categoriasExibidas.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.nome}</option>
          ))}
        </select>
      </label>
      <FiltroExclusivo />
      <label style={{ flex: '1 1 200px' }}>
        {t('produtos.localidade')}
        <input
          type="text"
          name="localidade"
          defaultValue={localidade}
          placeholder={t('produtos.localidadePlaceholder')}
          onChange={aplicarComDebounce}
        />
      </label>
      <div style={{ flexBasis: '100%', height: 0 }}></div>
      <label style={{ flex: '0 1 90px' }}>
        Preço máx. (€)
        <input type="number" step="0.01" min="0" name="preco_max" defaultValue={precoMax} onChange={aplicarComDebounce} />
      </label>
      {(categoriaId || localidade || pesquisa || precoMax) && (
        <Link href={tipo !== 'produtos' ? `/produtos?tipo=${tipo}` : '/produtos'} className="btn btn-secondary">{t('produtos.limparFiltros')}</Link>
      )}
    </form>
  )
}
