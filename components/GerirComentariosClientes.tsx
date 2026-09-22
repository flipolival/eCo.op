'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { ComentarioUtilizador, Perfil } from '@/lib/supabase'
import { formatarData } from '@/lib/formatarData'

export default function GerirComentariosClientes({ produtorId }: { produtorId: string }) {
  const [comentarios, setComentarios] = useState<(ComentarioUtilizador & { perfilCliente?: Perfil })[]>([])
  const [loading, setLoading] = useState(true)
  const [aEditarId, setAEditarId] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [aGuardar, setAGuardar] = useState(false)

  async function carregar() {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('comentarios_utilizador')
      .select('*')
      .eq('autor_produtor_id', produtorId)
      .order('criado_em', { ascending: false })

    if (error) {
      console.error(error)
      setLoading(false)
      return
    }

    let lista = (data as unknown as ComentarioUtilizador[]) || []

    // Busca os perfis dos clientes comentados, separadamente
    const ids = [...new Set(lista.map((c) => c.utilizador_id))]
    if (ids.length > 0) {
      const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', ids)
      const perfisPorId = new Map((perfis || []).map((p: any) => [p.user_id, p]))
      lista = lista.map((c) => ({ ...c, perfilCliente: perfisPorId.get(c.utilizador_id) }))
    }

    setComentarios(lista)
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [produtorId])

  function iniciarEdicao(c: ComentarioUtilizador) {
    setAEditarId(c.id)
    setTexto(c.comentario)
  }

  async function guardar(id: string) {
    setAGuardar(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('comentarios_utilizador')
      .update({ comentario: texto, atualizado_em: new Date().toISOString() })
      .eq('id', id)

    if (!error) {
      setComentarios((prev) => prev.map((c) => (c.id === id ? { ...c, comentario: texto } : c)))
      setAEditarId(null)
    }
    setAGuardar(false)
  }

  async function eliminar(id: string) {
    const confirmar = window.confirm('Eliminar este comentário?')
    if (!confirmar) return

    const supabase = createClient()
    await supabase.from('comentarios_utilizador').delete().eq('id', id)
    setComentarios((prev) => prev.filter((c) => c.id !== id))
  }

  if (loading) return null

  return (
    <div className="produtor-box">
      <h2>Comentários que fizeste sobre clientes</h2>
      {comentarios.length === 0 ? (
        <p className="empty-state">
          Ainda não comentaste nenhum cliente. Podes fazê-lo em &quot;Encomendas recebidas&quot;, depois de uma encomenda ser marcada como entregue.
        </p>
      ) : (
        <ul className="forum-lista-respostas">
          {comentarios.map((c) => (
            <li key={c.id} className="forum-resposta">
              <p className="forum-resposta-autor">
                {c.perfilCliente?.nome_exibicao || 'Cliente'} ·{' '}
                {formatarData(c.criado_em)}
              </p>

              {aEditarId === c.id ? (
                <div className="form">
                  <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-primary" onClick={() => guardar(c.id)} disabled={aGuardar}>
                      {aGuardar ? 'A guardar...' : 'Guardar'}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setAEditarId(null)} disabled={aGuardar}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p>{c.comentario}</p>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                      onClick={() => iniciarEdicao(c)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem', color: '#614051', borderColor: 'var(--cor-logo)' }}
                      onClick={() => eliminar(c.id)}
                    >
                      Eliminar
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
