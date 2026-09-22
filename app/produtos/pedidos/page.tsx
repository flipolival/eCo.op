'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import type { AvisoProduto } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type GrupoTermo = {
  termo: string
  pendentes: AvisoProduto[]
  disponivelDesde?: string
}

const TRINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000

export default function ProdutosPedidosPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [avisos, setAvisos] = useState<AvisoProduto[]>([])
  const [loading, setLoading] = useState(true)
  const [aMarcar, setAMarcar] = useState<string | null>(null)
  const [novoTermo, setNovoTermo] = useState('')
  const [aCriar, setACriar] = useState(false)
  const [erroCriar, setErroCriar] = useState('')
  const [aRemover, setARemover] = useState<string | null>(null)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (userData.user) {
      setUserId(userData.user.id)
      const { data: produtor } = await supabase
        .from('produtores')
        .select('id')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      setProdutorId(produtor?.id || null)
    }

    const ha30Dias = new Date(Date.now() - TRINTA_DIAS_MS).toISOString()

    const { data } = await supabase
      .from('avisos_produtos')
      .select('*')
      .or(`estado.eq.pendente,marcado_disponivel_em.gte.${ha30Dias}`)
      .order('criado_em', { ascending: false })

    setAvisos((data as unknown as AvisoProduto[]) || [])
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
  }, [])

  async function marcarDisponivel(termo: string) {
    if (!userId) return
    setAMarcar(termo)
    const supabase = createClient()

    const pendentesDoTermo = avisos.filter((a) => a.termo === termo && a.estado === 'pendente')

    const { error } = await supabase
      .from('avisos_produtos')
      .update({
        estado: 'disponivel',
        marcado_disponivel_por: userId,
        marcado_disponivel_em: new Date().toISOString(),
      })
      .eq('termo', termo)
      .eq('estado', 'pendente')

    if (!error) {
      for (const aviso of pendentesDoTermo) {
        await enviarNotificacao({
          userId: aviso.user_id,
          tipo: 'produto_disponivel',
          titulo: t('pp.tituloNotif'),
          mensagem: `"${termo}" ${t('pp.mensagemNotif')}`,
          link: '/produtos',
        })
      }
      await carregar()
    }
    setAMarcar(null)
  }

  async function handleCriarPedido(e: React.FormEvent) {
    e.preventDefault()
    setErroCriar('')

    if (!userId) {
      setErroCriar(t('qp.precisaSessaoPedir'))
      return
    }

    const termo = novoTermo.trim().toLowerCase()
    if (!termo) return

    const jaTem = avisos.some((a) => a.user_id === userId && a.termo === termo && a.estado === 'pendente')
    if (jaTem) {
      setErroCriar(t('pp.jaPediste'))
      return
    }

    setACriar(true)
    const supabase = createClient()
    const { error } = await supabase.from('avisos_produtos').insert({ termo, user_id: userId })

    if (error) {
      setErroCriar('Não foi possível publicar o pedido: ' + error.message)
      setACriar(false)
      return
    }

    const { data: produtoresInteressados } = await supabase
      .from('produtores')
      .select('user_id')
      .eq('aprovado', true)
      .eq('notificar_procura_sem_resultado', true)

    if (produtoresInteressados && produtoresInteressados.length > 0) {
      const notificacoes = produtoresInteressados.map((p: any) => ({
        user_id: p.user_id,
        tipo: 'procura_sem_resultado',
        titulo: 'Um cliente procurou um produto que não está disponível',
        mensagem: `Alguém pesquisou por "${termo}" e não encontrou nenhum produto correspondente.`,
        link: '/produtor/dashboard',
      }))
      await supabase.from('notificacoes').insert(notificacoes)
    }

    setNovoTermo('')
    setACriar(false)
    await carregar()
  }

  async function handleRemoverPedido(id: string) {
    if (!userId) return
    if (!window.confirm(t('qp.confirmarRemover'))) return
    setARemover(id)
    const supabase = createClient()
    await supabase.from('avisos_produtos').delete().eq('id', id).eq('user_id', userId)
    await carregar()
    setARemover(null)
  }

  if (loading) return <p>{t('pp.aCarregar')}</p>

  // Agrupa por termo: um grupo "pendente" (ainda ninguém marcou disponível)
  // ou um grupo "disponível" (marcado nos últimos 30 dias)
  const grupos = new Map<string, GrupoTermo>()
  for (const aviso of avisos) {
    if (!grupos.has(aviso.termo)) {
      grupos.set(aviso.termo, { termo: aviso.termo, pendentes: [] })
    }
    const grupo = grupos.get(aviso.termo)!
    if (aviso.estado === 'pendente') {
      grupo.pendentes.push(aviso)
    } else if (aviso.marcado_disponivel_em) {
      if (!grupo.disponivelDesde || aviso.marcado_disponivel_em > grupo.disponivelDesde) {
        grupo.disponivelDesde = aviso.marcado_disponivel_em
      }
    }
  }

  const pendentes = [...grupos.values()].filter((g) => g.pendentes.length > 0)
  const disponiveis = [...grupos.values()].filter((g) => g.pendentes.length === 0 && g.disponivelDesde)

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <div>
          <h1>{t('pp.titulo')}</h1>
          <p>
            {t('pp.subtitulo')}
          </p>
        </div>
      </div>

      {userId ? (
        <form onSubmit={handleCriarPedido} className="form dashboard-novo-produto form-pedido-produto" style={{ marginBottom: '1.5rem' }}>
          <label>
            {t('pp.novoPedidoLabel')}
            <input
              value={novoTermo}
              onChange={(e) => setNovoTermo(e.target.value)}
              placeholder={t('pp.novoPedidoPlaceholder')}
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aCriar}>
            {aCriar ? t('qp.aPublicar') : t('qp.criarPedido')}
          </button>
          {erroCriar && <p className="form-mensagem form-mensagem--erro">{erroCriar}</p>}
        </form>
      ) : (
        <p className="empty-state">{t('qp.precisaSessaoPedir')}</p>
      )}

      <h2>{t('pp.aindaPorEncontrar')}</h2>
      {pendentes.length === 0 && <p className="empty-state">{t('pp.naoHaPendentes')}</p>}
      <ul className="forum-lista-respostas">
        {pendentes.map((grupo) => (
          <li key={grupo.termo} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ textTransform: 'capitalize' }}>{grupo.termo}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {t('pp.pedidoVez')} {grupo.pendentes.length} {grupo.pendentes.length === 1 ? t('pp.vez') : t('pp.vezes')}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {produtorId && (
                  <button
                    className="btn btn-primary"
                    onClick={() => marcarDisponivel(grupo.termo)}
                    disabled={aMarcar === grupo.termo}
                  >
                    {aMarcar === grupo.termo ? t('pp.aMarcar') : t('pp.marcarDisponivel')}
                  </button>
                )}
                {(() => {
                  const meuPedido = grupo.pendentes.find((a) => a.user_id === userId)
                  if (!meuPedido) return null
                  return (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleRemoverPedido(meuPedido.id)}
                      disabled={aRemover === meuPedido.id}
                    >
                      {aRemover === meuPedido.id ? t('qp.aRemover') : t('qp.remover')}
                    </button>
                  )
                })()}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {disponiveis.length > 0 && (
        <>
          <h2 style={{ marginTop: '2rem' }}>{t('pp.recentementeDisponiveis')}</h2>
          <ul className="forum-lista-respostas">
            {disponiveis.map((grupo) => (
              <li key={grupo.termo} className="forum-resposta">
                <strong style={{ textTransform: 'capitalize' }}>{grupo.termo}</strong>
                <span className="forum-categoria-badge" style={{ marginLeft: '0.5rem' }}>{t('pp.disponivel')}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
