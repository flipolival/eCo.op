'use client'

import { useLocale } from '@/lib/i18n'
import type { TipoProduto } from '@/lib/categorias'

type Props = {
  tipo: TipoProduto
  ehProdutor: boolean
  categoriaId: string
  localidade: string
  pesquisa: string
  precoMax: string
}

// Três separadores do Mercado: Produtos, Serviços e Segunda mão. A ordem
// muda consoante o utilizador seja produtor (Produtos, Serviços, Segunda
// mão) ou consumidor (Segunda mão, Produtos, Serviços, já que só pode
// publicar em segunda mão). Preserva os restantes filtros ativos
// (categoria, localidade, pesquisa, preço) ao trocar de separador.
export default function AbasMercado({ tipo, ehProdutor, categoriaId, localidade, pesquisa, precoMax }: Props) {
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

  const abasProduto = { valor: 'produtos' as const, rotulo: t('produtos.abaProdutos') }
  const abasServico = { valor: 'servicos' as const, rotulo: t('produtos.abaServicos') }
  const abaSegundaMao = { valor: 'segunda-mao' as const, rotulo: t('produtos.abaSegundaMao') }
  const abas = ehProdutor ? [abasProduto, abasServico, abaSegundaMao] : [abaSegundaMao, abasProduto, abasServico]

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
      {!ehProdutor && (tipo === 'produtos' || tipo === 'servicos') && (
        <p className="form-mensagem" style={{ marginTop: '0.5rem' }}>
          {t('produtos.mensagemConsumidorAba')}
          <a href="/produtor/registo">{t('novop.linkRegistoProdutor')}</a>.
        </p>
      )}
    </div>
  )
}
