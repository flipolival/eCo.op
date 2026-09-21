'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function CooperativaPage() {
  const { t } = useLocale()
  const [cooperativaNome, setCooperativaNome] = useState<string | null>(null)
  const [cooperativaId, setCooperativaId] = useState<string | null>(null)
  const [confirmada, setConfirmada] = useState(false)
  const [membros, setMembros] = useState<{ user_id: string; nome_exibicao: string }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_nome, cooperativa_confirmada, cooperativa_id')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      setCooperativaNome(perfil?.cooperativa_nome || null)
      setCooperativaId(perfil?.cooperativa_id || null)
      setConfirmada(!!perfil?.cooperativa_confirmada)

      if (perfil?.cooperativa_nome && perfil?.cooperativa_confirmada) {
        const { data: lista } = await supabase
          .from('perfis')
          .select('user_id, nome_exibicao')
          .ilike('cooperativa_nome', perfil.cooperativa_nome)
          .eq('cooperativa_confirmada', true)
        setMembros(lista || [])
      }

      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('coop.titulo')}</h1>

      {!cooperativaNome && (
        <>
          <p>{t('coop.naoIndicaste')}</p>
          <a href="/perfil/editar" className="btn btn-primary">{t('coop.editarPerfil')}</a>
        </>
      )}

      {cooperativaNome && (
        <div className="produtor-box">
          <p style={{ margin: 0 }}>
            {t('coop.membroDe')} <strong>{cooperativaNome}</strong>
          </p>
          {confirmada ? (
            <p style={{ color: 'var(--verde-oliva)', fontWeight: 600 }}>{t('coop.confirmado')}</p>
          ) : (
            <p className="form-mensagem">{t('coop.aguardaAdmin')}</p>
          )}
        </div>
      )}

      {confirmada && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <a
                href={`/produtos/cooperativa/${encodeURIComponent(cooperativaNome!)}`}
                className="btn btn-secondary"
                style={{ color: 'var(--terra)', borderColor: 'var(--cor-logo)' }}
              >
                {t('coop.verProdutos')}
              </a>

              {cooperativaId && (
                <a
                  href={`/cooperativas/${cooperativaId}`}
                  className="btn btn-secondary"
                  style={{ color: 'var(--terra)', borderColor: 'var(--cor-logo)' }}
                >
                  {t('coop.verPerfil')}
                </a>
              )}
            </div>

            <a
              href="/perfil/cooperativa/mensagens"
              className="btn btn-primary"
              style={{ background: 'var(--verde-oliva)', borderColor: 'var(--verde-oliva)', display: 'inline-block', width: 'fit-content' }}
            >
              {t('coopmsg.falarComCooperativa')}
            </a>

            <a
              href="/perfil/cooperativa/produtores"
              className="btn btn-secondary"
              style={{ display: 'inline-block', width: 'fit-content' }}
            >
              {t('coopprod.titulo')}
            </a>
          </div>

          <h2 style={{ marginTop: '2rem' }}>{t('coop.membrosTitulo')}</h2>
          {membros.length === 0 ? (
            <p className="empty-state">{t('coop.semMembros')}</p>
          ) : (
            <ul className="forum-lista-respostas">
              {membros.map((m) => (
                <li key={m.user_id} className="forum-resposta">
                  <a href={`/utilizadores/${m.user_id}`}>{m.nome_exibicao}</a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

    </section>
  )
}
