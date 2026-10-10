'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Produto } from '@/lib/supabase'
import NotificarProcuraSemResultado from './NotificarProcuraSemResultado'
import { useLocale } from '@/lib/i18n'
import Paginacao from './Paginacao'
import type { TipoProduto } from '@/lib/categorias'

const ITENS_POR_PAGINA = 10

export default function ProdutosGrid({
  produtos,
  temFiltros,
  termoPesquisa,
  tipoMercado = 'produtos',
}: {
  produtos: Produto[]
  temFiltros: boolean
  termoPesquisa?: string
  tipoMercado?: TipoProduto
}) {
  const { t } = useLocale()
  const [tipo, setTipo] = useState<'consumidor' | 'negocio'>('consumidor')
  const [paginaAtual, setPaginaAtual] = useState(1)

  useEffect(() => {
    async function verificar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      const { data: perfil } = await supabase
        .from('perfis')
        .select('tipo')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil?.tipo === 'negocio') setTipo('negocio')
    }
    verificar()
  }, [])

  // Um produto sem os campos definidos (produtos antigos) é tratado como
  // visível por omissão, para não desaparecer produtos já existentes.
  const produtosVisiveis = produtos.filter((p) =>
    tipo === 'negocio' ? p.visivel_negocio !== false : p.visivel_consumidor !== false
  )

  const totalPaginas = Math.max(1, Math.ceil(produtosVisiveis.length / ITENS_POR_PAGINA))

  // Volta à página 1 sempre que o número de produtos visíveis muda.
  // Ajustado durante o render, em vez de num efeito, para evitar um
  // render extra desnecessário.
  const [tamanhoAnterior, setTamanhoAnterior] = useState(produtosVisiveis.length)
  if (produtosVisiveis.length !== tamanhoAnterior) {
    setTamanhoAnterior(produtosVisiveis.length)
    setPaginaAtual(1)
  }

  const paginaSegura = Math.min(paginaAtual, totalPaginas)

  if (produtosVisiveis.length === 0) {
    if (termoPesquisa) {
      return <NotificarProcuraSemResultado termo={termoPesquisa} tipoMercado={tipoMercado} />
    }
    return (
      <p className="empty-state">
        {temFiltros
          ? tipoMercado === 'servicos'
            ? 'Nenhum serviço encontrado com estes filtros.'
            : tipoMercado === 'segunda-mao'
              ? 'Nenhum artigo em segunda mão encontrado com estes filtros.'
              : 'Nenhum produto encontrado com estes filtros.'
          : tipoMercado === 'servicos'
            ? 'Ainda não há serviços publicados. Volta em breve.'
            : tipoMercado === 'segunda-mao'
              ? 'Ainda não há artigos em segunda mão publicados. Volta em breve.'
              : 'Ainda não há produtos publicados. Volta em breve — os produtores estão a preparar os seus catálogos.'}
      </p>
    )
  }

  const produtosPaginados = produtosVisiveis.slice((paginaSegura - 1) * ITENS_POR_PAGINA, paginaSegura * ITENS_POR_PAGINA)

  return (
    <>
    <div className="produtos-grid">
      {produtosPaginados.map((produto) => (
        <a key={produto.id} href={`/produtos/${produto.id}`} className="produto-card">
          <div className="produto-imagem">
            {produto.fotos?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={produto.fotos[0]} alt={produto.titulo} />
            ) : (
              <div className="produto-imagem-placeholder" aria-hidden="true">🌿</div>
            )}
            {produto.segunda_mao && (
              <span className="produto-badge">{t('segmao.badge')}</span>
            )}
          </div>
          <div className="produto-info">
            <h3>{produto.titulo}</h3>
            {produto.produtores ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0.2rem 0' }}>
                {produto.produtores.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                  <img
                    src={produto.produtores.foto_url}
                    alt=""
                    style={{ width: '0.8rem', height: '0.8rem', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <span style={{ width: '0.8rem', height: '0.8rem', borderRadius: '50%', background: 'var(--borda)', flexShrink: 0, display: 'inline-block' }} />
                )}
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {produto.produtores.nome_negocio || produto.produtores.nome}
                </span>
              </div>
            ) : produto.perfis && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0.2rem 0' }}>
                {produto.perfis.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                  <img
                    src={produto.perfis.foto_url}
                    alt=""
                    style={{ width: '0.8rem', height: '0.8rem', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <span style={{ width: '0.8rem', height: '0.8rem', borderRadius: '50%', background: 'var(--borda)', flexShrink: 0, display: 'inline-block' }} />
                )}
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {produto.perfis.nome_exibicao}
                </span>
              </div>
            )}
            {(produto.produtores as any)?.cooperativa_nome && (
              <p style={{ margin: '0 0 0.2rem', fontSize: '0.8rem', color: 'var(--verde-oliva)' }}>
                {t('coop.rotulo')}: {(produto.produtores as any).cooperativa_nome}
              </p>
            )}
            {produto.categorias && produto.categorias.length > 0 && (
              <div className="forum-categorias" style={{ margin: '0.25rem 0' }}>
                {produto.categorias.map((cat) => (
                  <span key={cat.id} className="forum-categoria-badge">{cat.nome}</span>
                ))}
              </div>
            )}
            <p className="produto-preco">
              {produto.eh_doacao
                ? 'Oferta (grátis)'
                : produto.preco
                ? produto.aceita_dinheiro && produto.aceita_boletos
                  ? `${produto.preco.toFixed(2)}€ ou ${produto.preco.toFixed(2)}β / ${produto.unidade}`
                  : produto.aceita_boletos
                  ? `${produto.preco.toFixed(2)}β / ${produto.unidade}`
                  : `${produto.preco.toFixed(2)}€ / ${produto.unidade}`
                : 'Preço a combinar'}
            </p>
            <p className="produto-quantidade">
              {produto.quantidade_disponivel != null
                ? `${produto.quantidade_disponivel} ${produto.unidade} disponíve${produto.quantidade_disponivel === 1 ? 'l' : 'is'}`
                : 'Sempre disponível'}
              {produto.produtores?.localidade
                ? ` · ${produto.produtores.localidade}`
                : produto.perfis?.localidade
                ? ` · ${produto.perfis.localidade}`
                : ''}
            </p>
          </div>
        </a>
      ))}
    </div>
    <Paginacao paginaAtual={paginaSegura} totalPaginas={totalPaginas} onChange={setPaginaAtual} />
    </>
  )
}
