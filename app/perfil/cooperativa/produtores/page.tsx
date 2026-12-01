'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { escolherCooperativa, listarCooperativasDoMembro } from '@/lib/cooperativasMembro'
import { mensagemDeErro } from '@/lib/erros'
import { useRouter } from 'next/navigation'

type ProdutorMembro = { user_id: string; nome_exibicao: string; cooperativa_coberto: boolean }

export default function ProdutoresCooperativaPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [cooperativaId, setCooperativaId] = useState<string | null>(null)
  const [cooperativaNome, setCooperativaNome] = useState<string | null>(null)
  const [temMensalidadeAtiva, setTemMensalidadeAtiva] = useState(false)
  const [produtores, setProdutores] = useState<ProdutorMembro[]>([])
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      router.push('/login')
      return
    }
    setUserId(userData.user.id)

    // Uma pessoa pode estar em várias cooperativas: ?cooperativa=ID escolhe qual.
    const minhas = await listarCooperativasDoMembro(supabase, userData.user.id)
    const escolhida = escolherCooperativa(minhas, new URLSearchParams(window.location.search).get('cooperativa'))

    if (!escolhida) {
      setErro('Só membros confirmados de uma cooperativa têm acesso a esta página.')
      setLoading(false)
      return
    }

    setCooperativaId(escolhida.id)
    setCooperativaNome(escolhida.nome)

    const { data: cooperativa } = await supabase
      .from('cooperativas')
      .select('stripe_subscription_id')
      .eq('id', escolhida.id)
      .maybeSingle()
    setTemMensalidadeAtiva(!!cooperativa?.stripe_subscription_id)

    const { data: linhas } = await supabase
      .from('cooperativa_membros')
      .select('user_id, coberto, perfis!inner(nome_exibicao, tipo)')
      .eq('cooperativa_id', escolhida.id)
      .eq('perfis.tipo', 'produtor')

    const lista = ((linhas || []) as unknown as { user_id: string; coberto: boolean; perfis: { nome_exibicao: string } | { nome_exibicao: string }[] }[])
      .map((l) => ({
        user_id: l.user_id,
        nome_exibicao: (Array.isArray(l.perfis) ? l.perfis[0]?.nome_exibicao : l.perfis?.nome_exibicao) || '',
        cooperativa_coberto: !!l.coberto,
      }))
      .sort((a, b) => a.nome_exibicao.localeCompare(b.nome_exibicao))

    setProdutores((lista as ProdutorMembro[]) || [])
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function alternarCobertura(targetUserId: string, coberto: boolean) {
    if (!userId || !cooperativaId) return
    setAGuardar(targetUserId)
    setErro('')
    try {
      const resposta = await fetch('/api/cooperativa/definir-cobertura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requesterId: userId, cooperativaId, targetUserId, coberto }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
      } else {
        setProdutores((lista) => lista.map((p) => (p.user_id === targetUserId ? { ...p, cooperativa_coberto: coberto } : p)))
      }
    } catch (e) {
      setErro(mensagemDeErro(e, 'Erro.'))
    } finally {
      setAGuardar(null)
    }
  }

  if (loading) return <p>{t('perfil.aCarregar')}</p>

  const numCobertos = produtores.filter((p) => p.cooperativa_coberto).length
  const blocos = Math.ceil(numCobertos / 5) || 0

  return (
    <section className="form-page">
      <h1>{t('coopprod.titulo')}{cooperativaNome ? ` — ${cooperativaNome}` : ''}</h1>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {cooperativaId && (
        <>
          {!temMensalidadeAtiva && <p className="empty-state">{t('coopprod.semMensalidadeAtiva')}</p>}

          {temMensalidadeAtiva && (
            <>
              <p style={{ color: 'var(--texto-suave)' }}>
                {t('coopprod.resumo').replace('{cobertos}', String(numCobertos)).replace('{blocos}', String(blocos))}
              </p>

              <ul className="forum-lista-respostas">
                {produtores.map((p) => (
                  <li key={p.user_id} className="forum-resposta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{p.nome_exibicao}</span>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                      {t('coopprod.coberto')}
                      <input
                        type="checkbox"
                        checked={p.cooperativa_coberto}
                        disabled={aGuardar === p.user_id}
                        onChange={(e) => alternarCobertura(p.user_id, e.target.checked)}
                      />
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

    </section>
  )
}
