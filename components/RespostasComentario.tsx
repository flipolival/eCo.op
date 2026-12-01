'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { RespostaComentario, Perfil } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { formatarData } from '@/lib/formatarData'
import { indexarPorUserId } from '@/lib/relacoes'

type Tabela = 'utilizador' | 'produtor'

/**
 * Mostra e permite criar respostas a um comentário (seja um comentário
 * sobre um cliente/negócio, seja um comentário sobre um produtor).
 *
 * Só o cliente/negócio e o produtor envolvidos nesse comentário podem
 * responder — a política de RLS garante isto no lado do servidor, e aqui
 * escondemos o formulário de resposta para quem não estiver envolvido.
 */
export default function RespostasComentario({
  comentarioId,
  tabela,
  clienteUserId,
  produtorUserId,
}: {
  comentarioId: string
  tabela: Tabela
  clienteUserId: string
  produtorUserId?: string | null
}) {
  const { t } = useLocale()
  const nomeTabela = tabela === 'utilizador' ? 'respostas_comentario_utilizador' : 'respostas_comentario_produtor'

  const [respostas, setRespostas] = useState<RespostaComentario[]>([])
  const [perfis, setPerfis] = useState<Map<string, Perfil>>(new Map())
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [aResponder, setAResponder] = useState(false)
  const [texto, setTexto] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    setUserId(userData.user?.id || null)

    const { data, error } = await supabase
      .from(nomeTabela)
      .select('*')
      .eq('comentario_id', comentarioId)
      .order('criado_em', { ascending: true })

    if (error) {
      console.error(error)
      setLoading(false)
      return
    }

    const lista = (data as unknown as RespostaComentario[]) || []
    setRespostas(lista)

    const idsAutores = [...new Set(lista.map((r) => r.autor_id))]
    if (idsAutores.length > 0) {
      const { data: perfisData } = await supabase.from('perfis').select('*').in('user_id', idsAutores)
      setPerfis(indexarPorUserId(perfisData))
    }

    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comentarioId])

  const podeResponder = !!userId && (userId === clienteUserId || (!!produtorUserId && userId === produtorUserId))

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setAGuardar(true)
    setErro('')

    const supabase = createClient()
    const { error } = await supabase.from(nomeTabela).insert({
      comentario_id: comentarioId,
      autor_id: userId,
      conteudo: texto,
    })

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    setTexto('')
    setAResponder(false)
    setAGuardar(false)
    await carregar()
  }

  async function eliminar(id: string) {
    if (!window.confirm(t('resc.confirmarEliminar'))) return
    const supabase = createClient()
    await supabase.from(nomeTabela).delete().eq('id', id)
    setRespostas((prev) => prev.filter((r) => r.id !== id))
  }

  if (loading) return null

  function linkAutor(autorId: string) {
    if (autorId === clienteUserId) return `/utilizadores/${autorId}`
    return null
  }

  return (
    <div style={{ marginTop: '0.5rem', paddingLeft: '1rem', borderLeft: '2px solid var(--creme-escuro)' }}>
      {respostas.map((r) => {
        const perfil = perfis.get(r.autor_id)
        const href = linkAutor(r.autor_id)
        const nome = perfil?.nome_exibicao || (r.autor_id === produtorUserId ? t('resc.produtor') : t('resc.utilizador'))
        return (
          <div key={r.id} style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
            <p className="forum-resposta-autor" style={{ margin: 0 }}>
              {href ? <a href={href}>{nome}</a> : nome} ·{' '}
              {formatarData(r.criado_em)}
            </p>
            <p style={{ margin: '0.15rem 0' }}>{r.conteudo}</p>
            {userId === r.autor_id && (
              <button
                className="btn btn-secondary"
                style={{ fontSize: '0.7rem', padding: '0.25rem 0.5rem' }}
                onClick={() => eliminar(r.id)}
              >
                {t('resc.eliminar')}
              </button>
            )}
          </div>
        )
      })}

      {podeResponder && (
        aResponder ? (
          <form onSubmit={enviar} className="form" style={{ marginTop: '0.5rem' }}>
            <textarea
              rows={2}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={t('resc.placeholder')}
              required
            />
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary" disabled={aGuardar}>
                {aGuardar ? t('resc.aEnviar') : t('resc.responder')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setAResponder(false)} disabled={aGuardar}>
                {t('resc.cancelar')}
              </button>
            </div>
            {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
          </form>
        ) : (
          <button
            className="btn btn-secondary"
            style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem', marginTop: '0.5rem' }}
            onClick={() => setAResponder(true)}
          >
            {t('resc.responder')}
          </button>
        )
      )}
    </div>
  )
}
