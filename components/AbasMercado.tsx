'use client'

import { useLocale } from '@/lib/i18n'
import type { TipoProduto } from '@/lib/categorias'

type Props = {
  tipo: TipoProduto
  categoriaId: string
  localidade: string
  pesquisa: string
  precoMax: string
}

// Três abas do Mercado: Produtos, Serviços e Segunda mão. Preserva os
// restantes filtros ativos (categoria, localidade, pesquisa, preço) ao
// trocar de aba.
export default function AbasMercado({ tipo, categoriaId, localidade, pesquisa, precoMax }: Props) {
  const { t } = useLocale()

  function href(aba: TipoProduto) {
    const params = new URLSearchParams()
    if (aba !== 'produtos') params.set('tipo', aba)
    if (categoriaId) params.set('categoria', categoriaId)
    if (localidade) params.set('localidade', localidade)
    if (pesquisa) params.set('pesquisa', pesquisa)
    if (precoMax) params.set('preco_max', precoMax)
    const query = params.toString()
    return query ? `/produtos?${query}` : '/produtos'
  }

  const abas: { valor: TipoProduto; rotulo: string }[] = [
    { valor: 'produtos', rotulo: t('produtos.abaProdutos') },
    { valor: 'servicos', rotulo: t('produtos.abaServicos') },
    { valor: 'segunda-mao', rotulo: t('produtos.abaSegundaMao') },
  ]

  return (
    <div className="form-row" style={{ margin: '1rem 0 0' }}>
      {abas.map((aba) => (
        <a
          key={aba.valor}
          href={href(aba.valor)}
          className={`btn ${tipo === aba.valor ? 'btn-primary' : 'btn-secondary'}`}
        >
          {aba.rotulo}
        </a>
      ))}
    </div>
  )
}
