'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { obterComunidade } from '@/lib/comunidades'
import { comunidadeDaUrl, cooperativaDaUrl } from '@/lib/comunidadeFiltro'
import { useLocale } from '@/lib/i18n'

// Aviso mostrado no topo das listas quando estão filtradas por uma comunidade
// (?comunidade=<id>): diz que só aparece o exclusivo dessa comunidade e
// permite voltar a ver tudo ou regressar à Economia Comunitária.
export default function AvisoFiltroComunidade() {
  const { t } = useLocale()
  const [id, setId] = useState<string | null>(null)
  const [cooperativaId, setCooperativaId] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [caminho, setCaminho] = useState('')

  useEffect(() => {
    const comunidadeId = comunidadeDaUrl()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o endereço do browser, só existe depois de montar
    setId(comunidadeId)
    const daCooperativa = cooperativaDaUrl()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o endereço do browser, só existe depois de montar
    setCooperativaId(daCooperativa)
    setCaminho(window.location.pathname)
    if (comunidadeId) {
      obterComunidade(createClient(), comunidadeId).then((c) => setNome(c?.nome || ''))
    } else if (daCooperativa) {
      createClient()
        .from('cooperativas')
        .select('nome')
        .eq('id', daCooperativa)
        .maybeSingle()
        .then(({ data }) => setNome(data?.nome || ''))
    }
  }, [])

  if (!id && !cooperativaId) return null
  const daCooperativa = !id && !!cooperativaId

  return (
    <p
      style={{
        background: 'var(--creme-escuro)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.6rem 0.9rem',
        margin: '0 0 1rem',
        fontSize: '0.9rem',
      }}
    >
      {daCooperativa ? '🏛️' : '👥'} {t(daCooperativa ? 'coopeco.mostrandoSo' : 'comueco.mostrandoSo')} <strong>{nome}</strong>.{' '}
      <Link href={caminho}>{t('comueco.verTudo')}</Link> ·{' '}
      <Link href={daCooperativa ? `/cooperativas/${cooperativaId}/economia` : `/comunidades/${id}/economia`}>
        {t(daCooperativa ? 'coopeco.voltar' : 'comueco.voltar')}
      </Link>
    </p>
  )
}
