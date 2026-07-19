import { createClient } from '@/lib/supabase'
import type { Produtor, Produto } from '@/lib/supabase'
import AvaliacoesProdutor from '@/components/AvaliacoesProdutor'

export const dynamic = 'force-dynamic'

async function getProdutor(id: string): Promise<Produtor | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('produtores')
    .select('*')
    .eq('id', id)
    .eq('aprovado', true)
    .single()

  if (error) {
    console.error(error)
    return null
  }
  return data as unknown as Produtor
}

async function getProdutosDoProdutor(id: string): Promise<Produto[]> {
  const supabase = createClient()
  const { data } = await supabase
    .from('produtos')
    .select('*')
    .eq('produtor_id', id)
    .eq('ativo', true)
    .order('criado_em', { ascending: false })
  return (data as unknown as Produto[]) || []
}

export default async function PerfilProdutorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const produtor = await getProdutor(id)

  if (!produtor) {
    return <p>Produtor não encontrado.</p>
  }

  const produtos = await getProdutosDoProdutor(produtor.id)

  return (
    <section className="produto-detalhe">
      <div className="produto-detalhe-imagem">
        {produtor.foto_url ? (
          <img src={produtor.foto_url} alt={produtor.nome_negocio || produtor.nome} />
        ) : (
          <div className="produto-imagem-placeholder">Sem foto</div>
        )}
      </div>

      <div className="produto-detalhe-info">
        <h1>{produtor.nome_negocio || produtor.nome}</h1>
        <p className="produto-local">{produtor.localidade}{produtor.concelho ? `, ${produtor.concelho}` : ''}</p>
        {produtor.descricao && <p>{produtor.descricao}</p>}

        <div style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
          {produtor.telefone && (
            <a className="btn btn-primary" href={`tel:${produtor.telefone}`}>
              Ligar: {produtor.telefone}
            </a>
          )}
          {produtor.email && (
            <a className="btn btn-secondary" href={`mailto:${produtor.email}`}>
              Enviar email
            </a>
          )}
          <a className="btn btn-secondary" href={`/mensagens/${produtor.user_id}`}>
            Enviar mensagem
          </a>
        </div>

        <h2>Produtos</h2>
        {produtos.length === 0 && <p className="empty-state">Sem produtos publicados de momento.</p>}
        <div className="produtos-grid">
          {produtos.map((produto) => (
            <a key={produto.id} href={`/produtos/${produto.id}`} className="produto-card">
              <div className="produto-imagem">
                {produto.fotos?.[0] ? (
                  <img src={produto.fotos[0]} alt={produto.titulo} />
                ) : (
                  <div className="produto-imagem-placeholder">Sem foto</div>
                )}
              </div>
              <div className="produto-info">
                <h3>{produto.titulo}</h3>
                <p className="produto-preco">
                  {produto.preco ? `${produto.preco.toFixed(2)} € / ${produto.unidade}` : 'Preço a combinar'}
                </p>
              </div>
            </a>
          ))}
        </div>

        <h2>Comentários</h2>
        <AvaliacoesProdutor produtorId={produtor.id} />
      </div>
    </section>
  )
}
