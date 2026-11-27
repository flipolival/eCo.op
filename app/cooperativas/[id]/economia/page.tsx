'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { ehMembroConfirmado } from '@/lib/cooperativasMembro'
import { obterEconomiaCooperativa, type EconomiaPorRamo } from '@/lib/economiaComunitaria'
import DiagramaEconomiaComunitaria from '@/components/DiagramaEconomiaComunitaria'
import { IconeCarrinho, IconeRelogio, IconeCaixa, IconeReciclagem, IconeJeira, IconeConversa } from '@/components/Icones'

// Economia Cooperativa: atalhos para o que foi partilhado exclusivamente com a
// cooperativa em cada secção, e as estatísticas de atividade. Só para membros
// confirmados da cooperativa.
export default function EconomiaCooperativaPage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [nome, setNome] = useState('')
  const [acesso, setAcesso] = useState<boolean | null>(null)
  const [economia, setEconomia] = useState<EconomiaPorRamo>({})
  const [erroEconomia, setErroEconomia] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      const membro = await ehMembroConfirmado(supabase, userData.user.id, params.id)
      if (!membro) {
        setAcesso(false)
        return
      }
      const [{ data: cooperativa }, resultadoEconomia] = await Promise.all([
        supabase.from('cooperativas').select('nome').eq('id', params.id).maybeSingle(),
        obterEconomiaCooperativa(supabase, params.id),
      ])
      setNome(cooperativa?.nome || '')
      setEconomia(resultadoEconomia.dados)
      setErroEconomia(resultadoEconomia.erro || '')
      setAcesso(true)
    }
    carregar()
  }, [params.id])

  if (acesso === null) return <p>{t('comu.aCarregar')}</p>
  if (acesso === false) return <p>{t('coopeco.semAcesso')}</p>

  // Mesma ordem e mesmos símbolos do menu principal, 2 por linha.
  const atalhos = [
    { href: `/produtos?cooperativa=${params.id}`, icone: <IconeCarrinho />, rotulo: t('nav.mercado') },
    { href: `/banco-servicos?cooperativa=${params.id}`, icone: <IconeRelogio />, rotulo: t('nav.bancoServicos') },
    { href: `/biblioteca?cooperativa=${params.id}`, icone: <IconeCaixa />, rotulo: t('nav.biblioteca') },
    { href: `/cadeia-circular?cooperativa=${params.id}`, icone: <IconeReciclagem />, rotulo: t('nav.roteiro') },
    { href: `/ajudadas?cooperativa=${params.id}`, icone: <IconeJeira />, rotulo: t('nav.jeira') },
    { href: `/forum?cooperativa=${params.id}`, icone: <IconeConversa />, rotulo: t('nav.forum') },
  ]

  return (
    <section className="form-page">
      <p style={{ margin: '0 0 0.5rem' }}>
        <a href={`/cooperativas/${params.id}`}>{t('coopeco.voltarCooperativa')}</a>
      </p>
      <h1 style={{ marginBottom: '0.25rem' }}>{t('coopeco.titulo')}</h1>
      <p style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>{nome}</p>
      <p style={{ color: 'var(--texto-suave)' }}>{t('coopeco.intro')}</p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', margin: '1rem 0 2rem' }}>
        {atalhos.map((a) => (
          <a
            key={a.href}
            href={a.href}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', textAlign: 'left', borderColor: 'var(--cor-logo)', color: 'var(--cor-logo)', padding: '0.7rem 0.9rem', fontSize: '0.9rem', lineHeight: 1.25, minWidth: 0 }}
          >
            <span aria-hidden="true" style={{ display: 'flex', flex: '0 0 auto', fontSize: '1.25rem' }}>{a.icone}</span>
            <span>{a.rotulo}</span>
          </a>
        ))}
      </div>

      <h2>{t('comueco.estatisticas')}</h2>
      <p style={{ color: 'var(--texto-suave)' }}>{t('econcoop.subtitulo')}</p>
      {erroEconomia ? (
        <p className="form-mensagem form-mensagem--erro">{t('econcoop.erro')}</p>
      ) : (
        <DiagramaEconomiaComunitaria dados={economia} cooperativaId={params.id} entidade="cooperativa" />
      )}
    </section>
  )
}
