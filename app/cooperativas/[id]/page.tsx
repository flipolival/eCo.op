import { createClient } from '@/lib/supabase'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import T from '@/components/T'
import DiagramaEconomiaComunitaria from '@/components/DiagramaEconomiaComunitaria'
import BotaoAdminMembro from '@/components/BotaoAdminMembro'
import AdminAcoesCooperativa from '@/components/AdminAcoesCooperativa'
import MembrosRecolhiveis from '@/components/MembrosRecolhiveis'
import BotaoPartilharConvite from '@/components/BotaoPartilharConvite'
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
  criado_por: string | null
}

async function getCooperativa(id: string): Promise<Cooperativa | null> {
  const supabase = createClient()
  const { data } = await supabase
    .from('cooperativas')
    .select('id, nome, descricao, localidade, email_publico, site, telefone, foto_url, ramos, ponto, criado_por')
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

async function souAdministrador(cooperativaId: string): Promise<boolean> {
  const supabase = await createClientServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id')
    .eq('user_id', user.id)
    .eq('cooperativa_id', cooperativaId)
    .eq('e_admin', true)
    .maybeSingle()

  return !!data
}

// Administrador da eCo.op (perfis.eh_admin), diferente de administrador de uma cooperativa.
async function souAdministradorEcoop(): Promise<boolean> {
  const supabase = await createClientServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const admin = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data } = await admin.from('perfis').select('eh_admin').eq('user_id', user.id).maybeSingle()
  return !!data?.eh_admin
}

async function souFundador(cooperativaId: string): Promise<boolean> {
  const supabase = await createClientServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase.from('cooperativas').select('criado_por').eq('id', cooperativaId).maybeSingle()
  return !!data && data.criado_por === user.id
}

type Membro = { user_id: string; nome_exibicao: string; foto_url: string | null; e_admin: boolean }

async function listarMembros(cooperativaId: string, comoAdminEcoop: boolean): Promise<Membro[]> {
  // O administrador da eCo.op pode não ser membro, por isso lê com permissões de serviço.
  const supabase = comoAdminEcoop
    ? createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
    : await createClientServer()
  const { data: linhas } = await supabase
    .from('cooperativa_membros')
    .select('user_id, criado_em, e_admin')
    .eq('cooperativa_id', cooperativaId)
    .order('criado_em', { ascending: true })

  const ids = (linhas || []).map((l: { user_id: string }) => l.user_id)
  const admins = new Set((linhas || []).filter((l: { e_admin: boolean }) => l.e_admin).map((l: { user_id: string }) => l.user_id))
  if (ids.length === 0) return []

  const { data: perfis } = await supabase
    .from('perfis')
    .select('user_id, nome_exibicao, foto_url')
    .in('user_id', ids)
  const mapa = new Map((perfis || []).map((p: { user_id: string; nome_exibicao: string | null; foto_url: string | null }) => [p.user_id, p]))

  return ids.map((uid: string) => ({
    user_id: uid,
    nome_exibicao: mapa.get(uid)?.nome_exibicao || 'Utilizador',
    foto_url: mapa.get(uid)?.foto_url || null,
    e_admin: admins.has(uid),
  }))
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
  const ehAdmin = podeEditar ? await souAdministrador(id) : false
  const ehFundador = podeEditar ? await souFundador(id) : false
  const ehAdminEcoop = await souAdministradorEcoop()
  // Membros confirmados e administradores da eCo.op veem a lista de membros e a economia.
  const podeVerInterno = podeEditar || ehAdminEcoop
  const { data: { user: utilizadorAtual } } = await (await createClientServer()).auth.getUser()

  // O diagrama só é mostrado a membros confirmados e a administradores da eCo.op (a função SQL também só lhes responde).
  const economia = podeVerInterno
    ? await obterEconomiaCooperativa(await createClientServer(), id)
    : null

  // A lista de membros só é mostrada a membros confirmados da cooperativa e a administradores da eCo.op.
  const membros = podeVerInterno ? await listarMembros(id, ehAdminEcoop && !podeEditar) : []

  return (
    <section className="form-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0 }}>
          {cooperativa.foto_url && (
            // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
            <img
              src={cooperativa.foto_url}
              alt=""
              style={{ width: 72, height: 72, flexShrink: 0, objectFit: 'contain', background: '#fff', borderRadius: 12 }}
            />
          )}
          <h1 style={{ margin: 0 }}>{cooperativa.nome}</h1>
        </div>
        {podeEditar && (
          <div style={{ flexShrink: 0 }}>
            <BotaoPartilharConvite caminho={`/perfil/cooperativa/entrar?cooperativa=${id}`} />
          </div>
        )}
      </div>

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
            {ehAdmin && !ehAdminEcoop && (
              <a href="/perfil/cooperativa/pedidos" className="btn btn-secondary" style={botaoGrelha}>
                <T k="pedcoop.botao" />
              </a>
            )}
          </>
        )}
      </div>

      {ehAdminEcoop && (
        <AdminAcoesCooperativa
          cooperativa={{
            id: cooperativa.id,
            nome: cooperativa.nome,
            descricao: cooperativa.descricao,
            localidade: cooperativa.localidade,
            email_publico: cooperativa.email_publico,
            site: cooperativa.site,
            telefone: cooperativa.telefone,
            foto_url: cooperativa.foto_url,
            ramos: cooperativa.ramos,
          }}
          nMembros={membros.length}
        />
      )}

      {podeVerInterno && (
        <>
          <MembrosRecolhiveis titulo={<><T k="coop.membrosTitulo" /> ({membros.length})</>}>
          {membros.length === 0 ? (
            <p className="empty-state"><T k="coop.semMembros" /></p>
          ) : (
            <ul className="forum-lista-respostas">
              {membros.map((m) => (
                <li key={m.user_id} className="forum-resposta" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {m.foto_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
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
                      {m.nome_exibicao[0].toUpperCase()}
                    </div>
                  )}
                  <a href={`/utilizadores/${m.user_id}`}>{m.nome_exibicao}</a>
                  {m.e_admin && (
                    <span style={{ background: 'var(--creme-escuro)', borderRadius: 999, padding: '0.1rem 0.6rem', fontSize: '0.8rem' }}>
                      <T k="coop.administrador" />
                    </span>
                  )}
                  {m.user_id !== utilizadorAtual?.id && m.user_id !== cooperativa.criado_por && (ehFundador || ehAdminEcoop || (ehAdmin && !m.e_admin)) && (
                    <BotaoAdminMembro
                      cooperativaId={id}
                      userId={m.user_id}
                      nome={m.nome_exibicao}
                      eAdmin={m.e_admin}
                      podeNomear={ehFundador || ehAdminEcoop}
                      podeDestituir={ehAdminEcoop}
                      podeRemover={ehFundador || ehAdminEcoop || (ehAdmin && !m.e_admin)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          </MembrosRecolhiveis>
        </>
      )}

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
