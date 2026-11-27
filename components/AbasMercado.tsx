'use client'

import { useLocale } from '@/lib/i18n'
import type { TipoProduto } from '@/lib/categorias'

type Props = {
  tipo: TipoProduto
  localidade: string
  pesquisa: string
  precoMax: string
  comunidade?: string
  cooperativa?: string
}

// Três separadores do Mercado: Produtos, Serviços e 2ª mão, sempre pela
// mesma ordem para todos os utilizadores. Preserva os filtros de
// localidade, pesquisa e preço ao trocar de separador, mas não a
// categoria — cada separador tem as suas próprias categorias.
export default function AbasMercado({ tipo, localidade, pesquisa, precoMax, comunidade, cooperativa }: Props) {
  const { t } = useLocale()

  function href(aba: TipoProduto) {
    const params = new URLSearchParams()
    if (aba !== 'produtos') params.set('tipo', aba)
    if (localidade) params.set('localidade', localidade)
    if (pesquisa) params.set('pesquisa', pesquisa)
    if (precoMax) params.set('preco_max', precoMax)
    if (comunidade) params.set('comunidade', comunidade)
    if (cooperativa) params.set('cooperativa', cooperativa)
    const query = params.toString()
    return query ? `/produtos?${query}` : '/produtos'
  }

  const abas = [
    { valor: 'produtos' as const, rotulo: t('produtos.abaProdutos') },
    { valor: 'servicos' as const, rotulo: t('produtos.abaServicos') },
    { valor: 'segunda-mao' as const, rotulo: t('produtos.abaSegundaMao') },
  ]

  return (
    <div style={{ marginTop: '1rem' }}>
      <div style={{ display: 'flex', gap: '1.5rem', borderBottom: '2px solid var(--borda)' }}>
        {abas.map((aba) => {
          const ativo = tipo === aba.valor
          return (
            <a
              key={aba.valor}
              href={href(aba.valor)}
              style={{
                padding: '0.5rem 0.1rem',
                fontWeight: 600,
                textDecoration: 'none',
                color: ativo ? 'var(--verde-oliva)' : 'var(--texto-suave)',
                borderBottom: ativo ? '2px solid var(--verde-oliva)' : '2px solid transparent',
                marginBottom: '-2px',
              }}
            >
              {aba.rotulo}
            </a>
          )
        })}
      </div>
    </div>
  )
}
