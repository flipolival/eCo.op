'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import {
  listarMeusGruposComunidade,
  listarMinhasCooperativas,
  type GrupoMensagens,
} from '@/lib/mensagensGrupo'
import Link from 'next/link'

export default function EscolherGrupoPage() {
  const router = useRouter()
  const { t } = useLocale()
  const params = useParams<{ tipo: string }>()
  const tipo = params.tipo === 'cooperativa' ? 'cooperativa' : 'comunidade'
  const [grupos, setGrupos] = useState<GrupoMensagens[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.push('/login')
        return
      }

      const lista =
        tipo === 'cooperativa'
          ? await listarMinhasCooperativas(supabase, userData.user.id)
          : await listarMeusGruposComunidade(supabase, userData.user.id)

      // Só há uma opção: não vale a pena mostrar uma lista.
      if (lista.length === 1) {
        window.location.replace(lista[0].href)
        return
      }

      setGrupos(lista)
      setLoading(false)
    }
    carregar()
  }, [tipo, router])

  if (loading) return <p>{t('msg.aCarregar')}</p>

  return (
    <section className="forum-topico-detalhe">
      <h1>{tipo === 'cooperativa' ? t('msg.escolherCooperativa') : t('msg.escolherComunidade')}</h1>
      <p>{t('msg.escolherSubtitulo')}</p>

      {grupos.length === 0 && (
        <p className="empty-state">
          {tipo === 'cooperativa' ? t('msg.semCooperativas') : t('msg.semComunidades')}
        </p>
      )}

      <ul className="forum-lista-respostas">
        {grupos.map((g) => (
          <li key={g.id} className="forum-resposta">
            <a href={g.href} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {g.foto_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={g.foto_url}
                  alt=""
                  style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }}
                />
              )}
              <strong>{g.nome}</strong>
            </a>
          </li>
        ))}
      </ul>

      <Link href="/mensagens" className="btn btn-secondary" style={{ display: 'inline-block', marginTop: '1rem' }}>
        {t('msg.voltarMensagens')}
      </Link>
    </section>
  )
}
