'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import type { ComentarioProdutor } from '@/lib/supabase'

export default function ComentariosProdutor({ produtorId }: { produtorId: string }) {
  const [comentarios, setComentarios] = useState<ComentarioProdutor[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  // Formulário de novo comentário / edição do comentário do próprio utilizador
  const [aEditar, setAEditar] = useState(false)
  const [texto, setTexto] = useState('')
  const [aGuardar, setAGuardar] = useState(false)

  async function carregar() {
    const supabase = createClient()

    const { data: userData } = await supabase.auth.getUser()
    setUserId(userData.user?.id || null)

    const { data: comentariosData, error: erroComentarios } = await supabase
      .from('comentarios_produtor')
      .select('*')
      .eq('produtor_id', produtorId)
      .order('criado_em', { ascending: false })

    if (erroComentarios) {
      console.error(erroComentarios)
      setLoading(false)
      return
    }

    // Vai buscar os perfis (nomes/fotos) dos autores separadamente,
    // já que não há uma foreign key direta entre comentarios_produtor e perfis.
    const idsAutores = [...new Set((comentariosData || []).map((c: any) => c.user_id))]
    let perfisPorId = new Map<string, any>()
    if (idsAutores.length > 0) {
      const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', idsAutores)
      perfisPorId = new Map((perfis || []).map((p: any) => [p.user_id, p]))
    }

    const completos = (comentariosData || []).map((c: any) => ({
      ...c,
      perfis: perfisPorId.get(c.user_id),
    }))

    setComentarios(completos as unknown as ComentarioProdutor[])
    setLoading(false)
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [produtorId])

  const meuComentario = comentarios.find((c) => c.user_id === userId)
  const outrosComentarios = comentarios.filter((c) => c.user_id !== userId)

  function iniciarEdicao() {
    setTexto(meuComentario?.comentario || '')
    setErro(null)
    setAEditar(true)
  }

  async function guardarComentario(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) {
      setErro('Precisas de ter sessão iniciada para comentar um produtor.')
      return
    }

    setAGuardar(true)
    setErro(null)
    const supabase = createClient()

    // upsert: cria o comentário se ainda não existir, ou atualiza o já existente
    // (há uma restrição única por produtor+utilizador na base de dados)
    const { error } = await supabase.from('comentarios_produtor').upsert(
      {
        produtor_id: produtorId,
        user_id: userId,
        comentario: texto,
        atualizado_em: new Date().toISOString(),
      },
      { onConflict: 'produtor_id,user_id' }
    )

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Notifica o produtor quando é um comentário novo (não uma edição)
    if (!meuComentario) {
      const { data: produtorDados } = await supabase
        .from('produtores')
        .select('user_id, nome_negocio, nome')
        .eq('id', produtorId)
        .maybeSingle()

      if (produtorDados && produtorDados.user_id !== userId) {
        const { data: perfilAutor } = await supabase
          .from('perfis')
          .select('nome_exibicao')
          .eq('user_id', userId)
          .maybeSingle()

        await enviarNotificacao({
          userId: produtorDados.user_id,
          tipo: 'comentario_produtor',
          titulo: 'Novo comentário no teu perfil',
          mensagem: `${perfilAutor?.nome_exibicao || 'Alguém'} deixou um comentário no teu perfil de produtor`,
          link: `/produtos`,
        })
      }
    }

    setAGuardar(false)
    setAEditar(false)
    await carregar()
  }

  async function eliminarComentario() {
    const confirmar = window.confirm('Tens a certeza que queres eliminar o teu comentário?')
    if (!confirmar) return

    const supabase = createClient()
    const { error } = await supabase
      .from('comentarios_produtor')
      .delete()
      .eq('produtor_id', produtorId)
      .eq('user_id', userId as string)

    if (error) {
      setErro(error.message)
      return
    }

    await carregar()
  }

  if (loading) return <p>A carregar comentários...</p>

  return (
    <div className="comentarios-produtor">
      <p style={{ marginBottom: '1rem' }}>
        {comentarios.length > 0
          ? `${comentarios.length} comentário${comentarios.length === 1 ? '' : 's'}`
          : 'Ainda sem comentários'}
      </p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {/* O meu comentário */}
      {userId && (
        <div className="produtor-box" style={{ marginBottom: '1.5rem' }}>
          {aEditar ? (
            <form onSubmit={guardarComentario} className="form">
              <label>
                O teu comentário
                <textarea
                  rows={3}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Conta a tua experiência com este produtor..."
                  required
                />
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={aGuardar}>
                  {aGuardar ? 'A guardar...' : 'Guardar comentário'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setAEditar(false)} disabled={aGuardar}>
                  Cancelar
                </button>
              </div>
            </form>
          ) : meuComentario ? (
            <>
              <p style={{ margin: 0, fontWeight: 700 }}>O teu comentário</p>
              <p>{meuComentario.comentario}</p>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button className="btn btn-secondary" onClick={iniciarEdicao}>Editar</button>
                <button
                  className="btn btn-secondary"
                  style={{ borderColor: '#b5652a', color: '#b5652a' }}
                  onClick={eliminarComentario}
                >
                  Eliminar
                </button>
              </div>
            </>
          ) : (
            <button className="btn btn-primary" onClick={iniciarEdicao}>
              Comentar este produtor
            </button>
          )}
        </div>
      )}

      {!userId && (
        <p className="form-mensagem">
          <a href="/login">Inicia sessão</a> para deixares um comentário a este produtor.
        </p>
      )}

      {/* Comentários de outras pessoas */}
      <ul className="forum-lista-respostas">
        {outrosComentarios.map((c) => (
          <li key={c.id} className="forum-resposta">
            <p className="forum-resposta-autor">
              {c.perfis?.nome_exibicao || 'utilizador'} · {new Date(c.criado_em).toLocaleDateString('pt-PT')}
            </p>
            <p>{c.comentario}</p>
          </li>
        ))}
        {outrosComentarios.length === 0 && !meuComentario && (
          <p className="empty-state">Ainda sem comentários. Sê o primeiro a comentar este produtor.</p>
        )}
      </ul>
    </div>
  )
}
