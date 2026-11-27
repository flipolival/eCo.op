'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { RAMOS_JEIRA, nomeDoRamo } from '@/lib/jeira'
import { formatarData } from '@/lib/formatarData'
import {
  TIPOS_ECONOMIA,
  linkDaAtividade,
  obterAtividadesRamo,
  type AtividadeEconomia,
  type TipoEconomia,
} from '@/lib/economiaComunitaria'
import GraficoCircular from '@/components/GraficoCircular'

// Uma cor por tipo de atividade (fatia e botão da legenda).
const COR_TIPO: Record<TipoEconomia, string> = {
  vendido: '#6b8f4e',
  prestado: '#4a90b8',
  emprestado: '#d9a441',
  doado: '#c0504d',
  transformado: '#7a6fa8',
  ajudada: '#3f9e9a',
  produto: '#6b8f4e',
  servico: '#4a90b8',
}

export default function AtividadesRamoPage() {
  const { t } = useLocale()
  return (
    <Suspense fallback={<p>{t('segmao.aCarregar')}</p>}>
      <AtividadesRamoConteudo />
    </Suspense>
  )
}

function AtividadesRamoConteudo() {
  const { t } = useLocale()
  const router = useRouter()
  const params = useParams<{ ramo: string }>()
  const searchParams = useSearchParams()
  const comunidadeId = searchParams.get('comunidade') || undefined
  const cooperativaId = comunidadeId ? undefined : searchParams.get('cooperativa') || undefined
  const tipoParam = searchParams.get('tipo')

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

  const contagens = useMemo(() => {
    const c: Partial<Record<TipoEconomia, number>> = {}
    for (const a of atividades) c[a.tipo] = (c[a.tipo] || 0) + 1
    return c
  }, [atividades])

  const tiposPresentes = TIPOS_ECONOMIA.filter((tp) => (contagens[tp.valor] || 0) > 0)

  // O tipo escolhido vem do endereço (?tipo=), para o botão "voltar" do browser funcionar.
  // Se só há um tipo, mostra logo a sua lista.
  const tipoSelecionado: TipoEconomia | null =
    tiposPresentes.find((tp) => tp.valor === tipoParam)?.valor || (tiposPresentes.length === 1 ? tiposPresentes[0].valor : null)

  function escolherTipo(tipo: string) {
    const novo = new URLSearchParams(searchParams.toString())
    if (novo.get('tipo') === tipo) novo.delete('tipo')
    else novo.set('tipo', tipo)
    router.push(`/economia/${params.ramo}?${novo.toString()}`, { scroll: false })
  }

  if (!ramo) return <p className="empty-state">{t('econ.atividades.ramoInvalido')}</p>

  const voltarHref = comunidadeId ? `/comunidades/${comunidadeId}` : cooperativaId ? `/cooperativas/${cooperativaId}` : '/'
  const voltarTexto = cooperativaId ? t('econ.atividades.voltarCooperativa') : t('econ.atividades.voltarComunidade')
  const doTipo = tipoSelecionado ? atividades.filter((a) => a.tipo === tipoSelecionado) : []
  const infoTipo = TIPOS_ECONOMIA.find((tp) => tp.valor === tipoSelecionado)

  return (
    <section>
      <p>
        <a href={voltarHref}>{voltarTexto}</a>
      </p>

      <h1>
        <span aria-hidden="true">{ramo.emoji}</span> {t('econ.atividades.titulo', { ramo: nomeDoRamo(ramo.valor, t) })}
      </h1>

      {loading ? (
        <p>{t('segmao.aCarregar')}</p>
      ) : erro ? (
        <p className="form-mensagem form-mensagem--erro">{t('econ.atividades.erro')}</p>
      ) : atividades.length === 0 ? (
        <p className="empty-state">{t('econ.atividades.vazio')}</p>
      ) : (
        <>
          <GraficoCircular
            titulo={t('econ.atividades.titulo', { ramo: nomeDoRamo(ramo.valor, t) })}
            fatias={TIPOS_ECONOMIA.map((tp) => ({
              id: tp.valor,
              rotulo: t(`econ.tipo.${tp.valor}`),
              emoji: tp.emoji,
              cor: COR_TIPO[tp.valor],
              valor: contagens[tp.valor] || 0,
            }))}
            aoSelecionar={escolherTipo}
            selecionada={tipoSelecionado}
            textoClique={t('econ.cliqueParaVer')}
          />
          <p style={{ textAlign: 'center', fontWeight: 600, margin: '0 0 1rem' }}>
            {t('econ.atividades.total', { n: atividades.length })}
          </p>

          {/* Legenda: também serve de atalho (e é a forma de escolher num ecrã tátil). */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center' }}>
            {tiposPresentes.map((tp) => {
              const escolhido = tipoSelecionado === tp.valor
              return (
                <button
                  key={tp.valor}
                  type="button"
                  className="btn btn-secondary"
                  aria-pressed={escolhido}
                  onClick={() => escolherTipo(tp.valor)}
                  style={{
                    borderColor: COR_TIPO[tp.valor],
                    borderWidth: escolhido ? 3 : 1,
                    borderStyle: 'solid',
                    fontWeight: escolhido ? 700 : 400,
                  }}
                >
                  <span aria-hidden="true">{tp.emoji}</span> {t(`econ.tipo.${tp.valor}`)} ({contagens[tp.valor]})
                </button>
              )
            })}
          </div>

          {!tipoSelecionado ? (
            <p style={{ textAlign: 'center', color: 'var(--texto-suave)', marginTop: '1.5rem' }}>
              {t('econ.atividades.escolhaTipo')}
            </p>
          ) : (
            <div style={{ marginTop: '1.5rem' }}>
              <h2 style={{ fontSize: '1.15rem' }}>
                <span aria-hidden="true">{infoTipo?.emoji}</span> {t(`econ.tipo.${tipoSelecionado}`)}{' '}
                <span style={{ color: 'var(--texto-suave)', fontWeight: 400 }}>({doTipo.length})</span>
              </h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.4rem' }}>
                {doTipo.map((a, i) => (
                  <li
                    key={`${a.origem}-${a.item_id}-${i}`}
                    className="produtor-box"
                    style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', textAlign: 'left', flexWrap: 'wrap' }}
                  >
                    <div>
                      <a href={linkDaAtividade(a)} style={{ fontWeight: 600 }}>
                        {a.titulo}
                      </a>
                      <div style={{ color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                        {a.autor_id ? (
                          <>
                            {t('econ.atividades.publicadoPor', { nome: '' })}
                            <a href={`/utilizadores/${a.autor_id}`}>{a.autor_nome || t('econ.atividades.membro')}</a>
                          </>
                        ) : (
                          t('econ.atividades.publicadoPor', { nome: a.autor_nome || t('econ.atividades.membro') })
                        )}
                      </div>
                    </div>
                    {a.data && (
                      <span style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                        {formatarData(a.data)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
