'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { createClient } from '@/lib/supabase'
import type { ComentarioUtilizador } from '@/lib/supabase'
import { formatarData } from '@/lib/formatarData'

export default function ComentariosRecebidos({ userId }: { userId: string }) {
  const { t } = useLocale()
  const [comentarios, setComentarios] = useState<ComentarioUtilizador[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('comentarios_utilizador')
        .select('*, produtores(*)')
        .eq('utilizador_id', userId)
        .order('criado_em', { ascending: false })

      if (error) {
        console.error(error)
        setLoading(false)
        return
      }

      setComentarios((data as unknown as ComentarioUtilizador[]) || [])
      setLoading(false)
    }
    carregar()
  }, [userId])

  if (loading) return null

  return (
    <div className="produtor-box">
      <h2>{t('coment.recebidosTitulo')}</h2>
      {comentarios.length === 0 ? (
        <p className="empty-state">{t('coment.recebidosVazio')}</p>
      ) : (
        <ul className="forum-lista-respostas">
          {comentarios.map((c) => (
            <li key={c.id} className="forum-resposta">
              <p className="forum-resposta-autor">
                <a href={`/produtores/${c.autor_produtor_id}`}>{c.produtores?.nome_negocio || c.produtores?.nome || 'Produtor / Prestador'}</a> ·{' '}
                {formatarData(c.criado_em)}
              </p>
              <p>{c.comentario}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
