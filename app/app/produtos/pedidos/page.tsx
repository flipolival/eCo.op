'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import type { AvisoProduto } from '@/lib/supabase'

type GrupoTermo = {
  termo: string
  pendentes: AvisoProduto[]
  disponivelDesde?: string
}

const TRINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000

export default function ProdutosPedidosPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [avisos, setAvisos] = useState<AvisoProduto[]>([])
  const [loading, setLoading] = useState(true)
  const [aMarcar, setAMarcar] = useState<string | null>(null)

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
          titulo: 'Um produto que procuraste já está disponível!',
          mensagem: `"${termo}" já foi publicado por um produtor. Vai ver ao Mercado.`,
          link: '/produtos',
        })
      }
      await carregar()
    }
    setAMarcar(null)
  }

  if (loading) return <p>A carregar...</p>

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
          <h1>Produtos pedidos</h1>
          <p>
            Produtos que a comunidade procurou mas ainda não encontrou no Mercado. Se és produtor
            e tens algum destes, publica-o e depois marca-o aqui como disponível.
          </p>
        </div>
        <a href="/produtos" className="btn btn-secondary">Voltar ao Mercado</a>
      </div>

      <h2>Ainda por encontrar</h2>
      {pendentes.length === 0 && <p className="empty-state">Não há pedidos pendentes de momento.</p>}
      <ul className="forum-lista-respostas">
        {pendentes.map((grupo) => (
          <li key={grupo.termo} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ textTransform: 'capitalize' }}>{grupo.termo}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  Pedido {grupo.pendentes.length} {grupo.pendentes.length === 1 ? 'vez' : 'vezes'}
                </p>
              </div>
              {produtorId && (
                <button
                  className="btn btn-primary"
                  onClick={() => marcarDisponivel(grupo.termo)}
                  disabled={aMarcar === grupo.termo}
                >
                  {aMarcar === grupo.termo ? 'A marcar...' : 'Marcar como disponível'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {disponiveis.length > 0 && (
        <>
          <h2 style={{ marginTop: '2rem' }}>Recentemente disponíveis</h2>
          <ul className="forum-lista-respostas">
            {disponiveis.map((grupo) => (
              <li key={grupo.termo} className="forum-resposta">
                <strong style={{ textTransform: 'capitalize' }}>{grupo.termo}</strong>
                <span className="forum-categoria-badge" style={{ marginLeft: '0.5rem' }}>Disponível</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
