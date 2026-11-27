'use client'

import type { Produto } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import T from '@/components/T'

function precoDoProduto(produto: Produto): string {
  if (produto.eh_doacao) return 'Doação'
  if (produto.preco == null) return 'Preço a combinar'
  return `${produto.preco.toFixed(2)}€ / ${produto.unidade}`
}

export default function GrelhaProdutosMercado({ produtos }: { produtos: Produto[] }) {
  const { t, tt } = useLocale()
  if (produtos.length === 0) {
    return <p className="empty-state">{t('grelha.produtosVazio')}</p>
  }

  return (
    <div className="produtos-grid">
      {produtos.map((produto) => (
        <a key={produto.id} href={`/produtos/${produto.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            {produto.fotos?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={produto.fotos[0]} alt={produto.titulo} />
            ) : (
              <div className="produto-imagem-placeholder" aria-hidden="true">🌿</div>
            )}
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              <T k="nav.mercado" />
            </span>
          </div>
          <div className="produto-info">
            <h3>{produto.titulo}</h3>
            <p className="produto-preco">{tt(precoDoProduto(produto))}</p>
          </div>
        </a>
      ))}
    </div>
  )
}
