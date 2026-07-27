import { createClient } from '@/lib/supabase'
import T from '@/components/T'

export const dynamic = 'force-dynamic'

type Cooperativa = { id: string; nome: string }
type Membro = { user_id: string; nome_exibicao: string; foto_url: string | null; tipo: string }

async function getCooperativa(id: string): Promise<Cooperativa | null> {
  const supabase = createClient()
  const { data } = await supabase.from('cooperativas').select('id, nome').eq('id', id).maybeSingle()
  return data as Cooperativa | null
}

async function getMembros(id: string): Promise<Membro[]> {
  const supabase = createClient()
  const { data } = await supabase
    .from('perfis')
    .select('user_id, nome_exibicao, foto_url, tipo')
    .eq('cooperativa_id', id)
    .eq('cooperativa_confirmada', true)
    .order('nome_exibicao')
  return (data || []) as Membro[]
}

export default async function CooperativaPublicaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cooperativa = await getCooperativa(id)

  if (!cooperativa) return <p><T k="pubcoop.naoEncontrada" /></p>

  const membros = await getMembros(id)

  return (
    <section className="form-page">
      <h1>{cooperativa.nome}</h1>

      <a
        href={`/produtos/cooperativa/${encodeURIComponent(cooperativa.nome)}`}
        className="btn btn-primary"
        style={{ marginTop: '0.5rem', display: 'inline-block' }}
      >
        <T k="coop.verProdutos" />
      </a>

      <h2 style={{ marginTop: '2rem' }}><T k="coop.membrosTitulo" /></h2>
      {membros.length === 0 ? (
        <p className="empty-state"><T k="coop.semMembros" /></p>
      ) : (
        <ul className="forum-lista-respostas">
          {membros.map((m) => (
            <li key={m.user_id} className="forum-resposta" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {m.foto_url ? (
                <img src={m.foto_url} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: '50%' }} />
              ) : (
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: 'var(--creme-escuro)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {m.nome_exibicao ? m.nome_exibicao[0].toUpperCase() : '?'}
                </div>
              )}
              <a href={`/utilizadores/${m.user_id}`}>{m.nome_exibicao}</a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
