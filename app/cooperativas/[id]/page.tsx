import { createClient } from '@/lib/supabase'
import { createClient as createClientServer } from '@/lib/supabase-server'
import T from '@/components/T'
import DiagramaEconomiaComunitaria from '@/components/DiagramaEconomiaComunitaria'
import BotaoConvite from '@/components/BotaoConvite'
import { obterEconomiaCooperativa } from '@/lib/economiaComunitaria'

export const dynamic = 'force-dynamic'

type Cooperativa = {
  id: string
  nome: string
  descricao: string | null
  localidade: string | null
  email_publico: string | null
  site: string | null
  telefone: string | null
  foto_url: string | null
  ramos: string[] | null
  ponto: { lat: number; lng: number } | null
}

async function getCooperativa(id: string): Promise<Cooperativa | null> {
  const supabase = createClient()
  const { data } = await supabase
    .from('cooperativas')
    .select('id, nome, descricao, localidade, email_publico, site, telefone, foto_url, ramos, ponto')
    .eq('id', id)
    .maybeSingle()
  return data as Cooperativa | null
}

async function souMembroConfirmado(cooperativaId: string): Promise<boolean> {
  const supabase = await createClientServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id')
    .eq('user_id', user.id)
    .eq('cooperativa_id', cooperativaId)
    .maybeSingle()

  return !!data
}

const botaoGrelha: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  width: '100%',
  minHeight: '3rem',
  boxSizing: 'border-box',
  margin: 0,
}

export default async function CooperativaPublicaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cooperativa = await getCooperativa(id)

  if (!cooperativa) return <p><T k="pubcoop.naoEncontrada" /></p>

  const podeEditar = await souMembroConfirmado(id)

  // O diagrama só é mostrado a membros confirmados (a função SQL também só lhes responde).
  const economia = podeEditar
    ? await obterEconomiaCooperativa(await createClientServer(), id)
    : null

  return (
    <section className="form-page">
      {cooperativa.foto_url && (
        // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
        <img
          src={cooperativa.foto_url}
          alt={cooperativa.nome}
          style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%', marginBottom: '0.75rem' }}
        />
      )}
      <h1>{cooperativa.nome}</h1>

      {cooperativa.descricao && <p style={{ whiteSpace: 'pre-wrap' }}>{cooperativa.descricao}</p>}

      {cooperativa.ramos && cooperativa.ramos.length > 0 && (
        <p style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', margin: '0.5rem 0' }}>
          {cooperativa.ramos.map((ramo) => (
            <span key={ramo} style={{ background: 'var(--creme-escuro)', borderRadius: 999, padding: '0.15rem 0.7rem', fontSize: '0.85rem' }}>
              <T k={`ramo.${ramo}`} />
            </span>
          ))}
        </p>
      )}

      {(cooperativa.localidade || cooperativa.email_publico || cooperativa.telefone || cooperativa.site) && (
        <>
          <h2 style={{ marginTop: '1.5rem' }}><T k="coop.infoTitulo" /></h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: '0.5rem 0 1rem' }}>
            {cooperativa.email_publico && (
              <li>✉️ <strong><T k="coop.labelEmail" />:</strong> <a href={`mailto:${cooperativa.email_publico}`}>{cooperativa.email_publico}</a></li>
            )}
            {cooperativa.telefone && (
              <li>📞 <strong><T k="coop.labelContacto" />:</strong> <a href={`tel:${cooperativa.telefone}`}>{cooperativa.telefone}</a></li>
            )}
            {cooperativa.localidade && (
              <li>
                📍 <strong><T k="coop.labelLocalizacao" />:</strong> {cooperativa.localidade}
                {cooperativa.ponto && Number.isFinite(cooperativa.ponto.lat) && Number.isFinite(cooperativa.ponto.lng) && (
                  <>
                    {' '}
                    (<a
                      href={`https://www.openstreetmap.org/?mlat=${cooperativa.ponto.lat}&mlon=${cooperativa.ponto.lng}#map=15/${cooperativa.ponto.lat}/${cooperativa.ponto.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    ><T k="coop.verNoMapa" /></a>)
                  </>
                )}
              </li>
            )}
            {cooperativa.site && (
              <li>🔗 <strong><T k="coop.labelSite" />:</strong> <a href={cooperativa.site} target="_blank" rel="noopener noreferrer">{cooperativa.site}</a></li>
            )}
          </ul>
        </>
      )}

      {/* Botões em grelha de 2 colunas: todos com a mesma largura e altura. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem', marginTop: '0.5rem' }}>
        <a href={`/produtos/cooperativa/${encodeURIComponent(cooperativa.nome)}`} className="btn btn-primary" style={botaoGrelha}>
          <T k="coop.verProdutos" />
        </a>

        {podeEditar && (
          <>
            <a
              href={`/perfil/cooperativa/mensagens?cooperativa=${id}`}
              className="btn btn-primary"
              style={{ ...botaoGrelha, background: 'var(--verde-oliva)', borderColor: 'var(--verde-oliva)' }}
            >
              <T k="coopmsg.falarComCooperativa" />
            </a>
            <a href={`/perfil/cooperativa/produtores?cooperativa=${id}`} className="btn btn-secondary" style={botaoGrelha}>
              <T k="coop.botaoMensalidade" />
            </a>
            <a href={`/cooperativas/${id}/editar`} className="btn btn-secondary" style={botaoGrelha}>
              <T k="coop.botaoEditar" />
            </a>
            <BotaoConvite
              caminho={`/perfil/cooperativa/entrar?cooperativa=${id}`}
              nome={cooperativa.nome}
              textoChave="convite.textoCooperativa"
              style={botaoGrelha}
            />
          </>
        )}
      </div>

      {economia && (
        <>
          <h2 style={{ marginTop: '2rem' }}><T k="econcoop.titulo" /></h2>
          <p style={{ color: 'var(--texto-suave)' }}><T k="econcoop.subtitulo" /></p>
          {economia.erro ? (
            <p className="form-mensagem form-mensagem--erro"><T k="econcoop.erro" /></p>
          ) : (
            <DiagramaEconomiaComunitaria dados={economia.dados} cooperativaId={id} entidade="cooperativa" />
          )}
        </>
      )}
    </section>
  )
}
