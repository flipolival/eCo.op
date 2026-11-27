'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import { obterComunidade } from '@/lib/comunidades'
import { obterEconomiaComunitaria, type EconomiaPorRamo } from '@/lib/economiaComunitaria'
import DiagramaEconomiaComunitaria from '@/components/DiagramaEconomiaComunitaria'

// Economia Comunitária de uma comunidade: atalhos para o que foi partilhado
// exclusivamente com ela em cada secção, e as estatísticas de atividade.
export default function EconomiaComunidadePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [comunidade, setComunidade] = useState<Comunidade | null>(null)
  const [economia, setEconomia] = useState<EconomiaPorRamo>({})
  const [erroEconomia, setErroEconomia] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      const [dadosComunidade, resultadoEconomia] = await Promise.all([
        obterComunidade(supabase, params.id),
        obterEconomiaComunitaria(supabase, params.id),
      ])
      setComunidade(dadosComunidade)
      setEconomia(resultadoEconomia.dados)
      setErroEconomia(resultadoEconomia.erro || '')
      setLoading(false)
    }
    carregar()
  }, [params.id])

  if (loading) return <p>{t('comu.aCarregar')}</p>
  if (!comunidade) return <p>{t('comu.naoEncontrada')}</p>

  const atalhos = [
    { href: `/ajudadas?comunidade=${comunidade.id}`, emoji: '🌾', rotulo: t('comueco.ajudadas') },
    { href: `/banco-servicos?comunidade=${comunidade.id}`, emoji: '🤝', rotulo: t('comueco.servicos') },
    { href: `/biblioteca?comunidade=${comunidade.id}`, emoji: '🔧', rotulo: t('comueco.coisas') },
    { href: `/cadeia-circular?comunidade=${comunidade.id}`, emoji: '♻️', rotulo: t('comueco.materiais') },
    { href: `/forum?comunidade=${comunidade.id}`, emoji: '💬', rotulo: t('comueco.topicos') },
    { href: `/produtos?comunidade=${comunidade.id}`, emoji: '🛒', rotulo: t('comueco.mercado') },
  ]

  return (
    <section className="form-page">
      <p style={{ margin: '0 0 0.5rem' }}>
        <a href={`/comunidades/${comunidade.id}`}>{t('comueco.voltarComunidade')}</a>
      </p>
      <h1 style={{ marginBottom: '0.25rem' }}>{t('econ.titulo')}</h1>
      <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>{comunidade.nome}</p>
      <p style={{ color: 'var(--texto-suave)' }}>{t('comueco.intro')}</p>

      <div style={{ display: 'grid', gap: '0.6rem', margin: '1rem 0 2rem' }}>
        {atalhos.map((a) => (
          <a key={a.href} href={a.href} className="btn btn-secondary" style={{ justifyContent: 'flex-start', textAlign: 'left' }}>
            <span aria-hidden="true" style={{ marginRight: '0.5rem' }}>{a.emoji}</span>
            {a.rotulo}
          </a>
        ))}
      </div>

      <h2>{t('comueco.estatisticas')}</h2>
      <p style={{ color: 'var(--texto-suave)' }}>{t('econ.subtitulo')}</p>
      {erroEconomia ? (
        <p className="form-mensagem form-mensagem--erro">{t('econ.erro')}</p>
      ) : (
        <DiagramaEconomiaComunitaria dados={economia} comunidadeId={comunidade.id} />
      )}
    </section>
  )
}
