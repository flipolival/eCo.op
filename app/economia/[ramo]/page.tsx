'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import { formatarData } from '@/lib/formatarData'
import {
  TIPOS_ECONOMIA,
  linkDaAtividade,
  obterAtividadesRamo,
  type AtividadeEconomia,
} from '@/lib/economiaComunitaria'

export default function AtividadesRamoPage() {
  return (
    <Suspense fallback={<p>A carregar...</p>}>
      <AtividadesRamoConteudo />
    </Suspense>
  )
}

function AtividadesRamoConteudo() {
  const { t } = useLocale()
  const params = useParams<{ ramo: string }>()
  const searchParams = useSearchParams()
  const comunidadeId = searchParams.get('comunidade') || undefined
  const cooperativaId = comunidadeId ? undefined : searchParams.get('cooperativa') || undefined

  const ramo = RAMOS_JEIRA.find((r) => r.valor === params.ramo)
  const [atividades, setAtividades] = useState<AtividadeEconomia[]>([])
  const [erro, setErro] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      if (!ramo || (!comunidadeId && !cooperativaId)) {
        setLoading(false)
        return
      }
      const resultado = await obterAtividadesRamo(supabase, { comunidadeId, cooperativaId }, ramo.valor)
      setAtividades(resultado.atividades)
      setErro(!!resultado.erro)
      setLoading(false)
    }
    carregar()
  }, [ramo, comunidadeId, cooperativaId])

  if (!ramo) return <p className="empty-state">{t('econ.atividades.ramoInvalido')}</p>

  const voltarHref = comunidadeId ? `/comunidades/${comunidadeId}` : cooperativaId ? `/cooperativas/${cooperativaId}` : '/'
  const voltarTexto = cooperativaId ? t('econ.atividades.voltarCooperativa') : t('econ.atividades.voltarComunidade')

  return (
    <section>
      <p>
        <a href={voltarHref}>{voltarTexto}</a>
      </p>

      <h1>
        <span aria-hidden="true">{ramo.emoji}</span>{' '}
        {t('econ.atividades.titulo', { ramo: nomeDoRamo(ramo.valor, t) })}
      </h1>

      {loading ? (
        <p>A carregar...</p>
      ) : erro ? (
        <p className="form-mensagem form-mensagem--erro">{t('econ.atividades.erro')}</p>
      ) : atividades.length === 0 ? (
        <p className="empty-state">{t('econ.atividades.vazio')}</p>
      ) : (
        <>
          <p style={{ color: 'var(--texto-suave)' }}>{t('econ.atividades.total', { n: atividades.length })}</p>

          {TIPOS_ECONOMIA.map((tp) => {
            const doTipo = atividades.filter((a) => a.tipo === tp.valor)
            if (doTipo.length === 0) return null
            return (
              <div key={tp.valor} style={{ marginTop: '1.5rem' }}>
                <h2 style={{ fontSize: '1.15rem' }}>
                  <span aria-hidden="true">{tp.emoji}</span> {t(`econ.tipo.${tp.valor}`)}{' '}
                  <span style={{ color: 'var(--texto-suave)', fontWeight: 400 }}>({doTipo.length})</span>
                </h2>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.4rem' }}>
                  {doTipo.map((a, i) => (
                    <li
                      key={`${a.origem}-${a.item_id}-${i}`}
                      className="produtor-box"
                      style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', textAlign: 'left' }}
                    >
                      <a href={linkDaAtividade(a)}>{a.titulo}</a>
                      {a.data && (
                        <span style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                          {formatarData(a.data)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </>
      )}
    </section>
  )
}
