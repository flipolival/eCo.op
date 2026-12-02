import type { Metadata } from 'next'
import { cache } from 'react'
import { createClient } from '@/lib/supabase-server'
import { metadadosDePartilha, resumir } from '@/lib/metadados'
import type { Produtor, Produto } from '@/lib/supabase'
import AvaliacoesProdutor from '@/components/AvaliacoesProdutor'
import T from '@/components/T'

export const dynamic = 'force-dynamic'

async function lerProdutor(id: string): Promise<Produtor | null> {
  const supabase = await createClient()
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

// Dedupe: a página e o generateMetadata pedem o mesmo produtor no mesmo pedido.
const getProdutor = cache(lerProdutor)

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const produtor = await getProdutor(id)
  if (!produtor) return { title: 'Produtor não encontrado', robots: { index: false } }

  // Só nome, descrição, localidade e foto: nunca contactos (telefone, email).
  const nome = produtor.nome_negocio || produtor.nome
  const descricao = resumir([produtor.localidade, resumir(produtor.descricao, 160)].filter(Boolean).join(' · '))
  return metadadosDePartilha({ titulo: nome, descricao, imagem: produtor.foto_url, caminho: `/produtores/${id}` })
}

async function getProdutosDoProdutor(id: string): Promise<Produto[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('produtos')
    .select('*')
    .eq('produtor_id', id)
    .eq('ativo', true)
    .order('criado_em', { ascending: false })
  return (data as unknown as Produto[]) || []
}

async function getCooperativaDoProdutor(userId: string | undefined): Promise<{ nome: string; confirmada: boolean } | null> {
  if (!userId) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', userId)
    .maybeSingle()
  if (!data?.cooperativa_nome) return null
  return { nome: data.cooperativa_nome, confirmada: !!data.cooperativa_confirmada }
}

async function getWebsiteDoProdutor(userId: string | undefined): Promise<string | null> {
  if (!userId) return null
  const supabase = await createClient()
  const { data } = await supabase.from('perfis').select('website').eq('user_id', userId).maybeSingle()
  return data?.website || null
}

async function estaAutenticado(): Promise<boolean> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  return !!data.user
}

export default async function PerfilProdutorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const produtor = await getProdutor(id)

  if (!produtor) {
    return <p><T k="pubp.naoEncontrado" /></p>
  }

  const produtos = await getProdutosDoProdutor(produtor.id)
  const cooperativa = await getCooperativaDoProdutor(produtor.user_id)
  const website = await getWebsiteDoProdutor(produtor.user_id)
  const autenticado = await estaAutenticado()

  return (
    <section className="produto-detalhe">
      <div className="produto-detalhe-imagem">
        {produtor.foto_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
          <img src={produtor.foto_url} alt={produtor.nome_negocio || produtor.nome} />
        ) : (
          <div className="produto-imagem-placeholder"><T k="pubp.semFoto" /></div>
        )}
      </div>

      <div className="produto-detalhe-info">
        <h1>{produtor.nome_negocio || produtor.nome}</h1>
        <p className="produto-local">{produtor.localidade}{produtor.concelho ? `, ${produtor.concelho}` : ''}</p>
        {cooperativa?.confirmada && (
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.85rem', color: 'var(--verde-oliva)', fontWeight: 600 }}>
            🤝 <T k="coop.badgeMembro" /> {cooperativa.nome}
          </p>
        )}
        {produtor.descricao && <p>{produtor.descricao}</p>}
        {website && (
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.9rem' }}>
            <T k="pubp.website" />: <a href={website.startsWith('http') ? website : `https://${website}`} target="_blank" rel="noopener noreferrer">{website}</a>
          </p>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0', alignItems: 'center', flexWrap: 'wrap' }}>
          {produtor.telefone && (
            autenticado ? (
              <a className="btn btn-primary" href={`tel:${produtor.telefone}`}>
                <T k="pubp.ligar" />: {produtor.telefone}
              </a>
            ) : (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                <a href="/login"><T k="pubp.iniciarSessaoVerContacto" /></a>
              </p>
            )
          )}
          <a className="btn btn-secondary" href={`/mensagens/${produtor.user_id}`}>
            <T k="pubp.enviarMensagem" />
          </a>
        </div>

        <h2><T k="pubp.produtos" /></h2>
        {produtos.length === 0 && <p className="empty-state"><T k="pubp.semProdutos" /></p>}
        <div className="produtos-grid">
          {produtos.map((produto) => (
            <a key={produto.id} href={`/produtos/${produto.id}`} className="produto-card">
              <div className="produto-imagem">
                {produto.fotos?.[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                  <img src={produto.fotos[0]} alt={produto.titulo} />
                ) : (
                  <div className="produto-imagem-placeholder"><T k="pubp.semFoto" /></div>
                )}
              </div>
              <div className="produto-info">
                <h3>{produto.titulo}</h3>
                <p className="produto-preco">
                  {produto.preco ? `${produto.preco.toFixed(2)} € / ${produto.unidade}` : <T k="pubp.precoCombinar" />}
                </p>
              </div>
            </a>
          ))}
        </div>

        <h2><T k="pubp.comentarios" /></h2>
        <AvaliacoesProdutor produtorId={produtor.id} />
      </div>
    </section>
  )
}
