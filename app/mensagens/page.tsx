'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Mensagem, Perfil } from '@/lib/supabase'
import { useLocale, tAtual } from '@/lib/i18n'
import { formatarDataHora } from '@/lib/formatarData'
import {
  destinoFalarCom,
  listarMeusGruposComunidade,
  listarMinhasCooperativas,
  type GrupoMensagens,
} from '@/lib/mensagensGrupo'
import { useRouter } from 'next/navigation'
import { indexarPorUserId } from '@/lib/relacoes'

type Conversa = {
  chave: string
  tipo: 'direta' | 'cooperativa' | 'comunidade'
  href: string
  nome: string
  ultimaMensagem: string
  ultimaData: string
  naoLidas: number
}

type MensagemGrupo = { autor_id: string; conteudo: string; criado_em: string }

/**
 * Para cada grupo (cooperativa/comunidade) devolve a mensagem mais recente,
 * já com o nome de quem a escreveu. Grupos sem mensagens não aparecem.
 */
async function carregarConversasGrupo(
  supabase: ReturnType<typeof createClient>,
  grupos: GrupoMensagens[],
  tabela: 'mensagens_cooperativa' | 'mensagens_comunidade',
  colunaGrupo: 'cooperativa_id' | 'comunidade_id',
  userId: string,
  textoTu: string
): Promise<Conversa[]> {
  if (grupos.length === 0) return []

  const { data } = await supabase
    .from(tabela)
    .select('*')
    .in(colunaGrupo, grupos.map((g) => g.id))
    .order('criado_em', { ascending: false })
    .limit(500)

  const linhas = (data as unknown as (MensagemGrupo & Record<string, string>)[]) || []
  const ultimaPorGrupo = new Map<string, MensagemGrupo>()
  for (const m of linhas) {
    const idGrupo = m[colunaGrupo]
    if (!ultimaPorGrupo.has(idGrupo)) ultimaPorGrupo.set(idGrupo, m)
  }
  if (ultimaPorGrupo.size === 0) return []

  const idsAutores = [...new Set([...ultimaPorGrupo.values()].map((m) => m.autor_id))]
  const { data: perfis } = await supabase
    .from('perfis')
    .select('user_id, nome_exibicao')
    .in('user_id', idsAutores)
  const nomes = new Map(((perfis ?? []) as Pick<Perfil, 'user_id' | 'nome_exibicao'>[]).map((p) => [p.user_id, p.nome_exibicao] as const))

  const conversas: Conversa[] = []
  for (const g of grupos) {
    const ultima = ultimaPorGrupo.get(g.id)
    if (!ultima) continue
    const autor = ultima.autor_id === userId ? textoTu : nomes.get(ultima.autor_id) || tAtual('prod.utilizador')
    conversas.push({
      chave: `${g.tipo}-${g.id}`,
      tipo: g.tipo,
      href: g.href,
      nome: g.nome,
      ultimaMensagem: `${autor}: ${ultima.conteudo}`,
      ultimaData: ultima.criado_em,
      naoLidas: 0,
    })
  }
  return conversas
}

export default function MensagensPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
  const [conversas, setConversas] = useState<Conversa[]>([])
  const [cooperativas, setCooperativas] = useState<GrupoMensagens[]>([])
  const [comunidades, setComunidades] = useState<GrupoMensagens[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }
      const userId = userData.user.id

      const [minhasCooperativas, minhasComunidades] = await Promise.all([
        listarMinhasCooperativas(supabase, userId),
        listarMeusGruposComunidade(supabase, userId),
      ])
      setCooperativas(minhasCooperativas)
      setComunidades(minhasComunidades)

      const { data } = await supabase
        .from('mensagens')
        .select('*')
        .or(`remetente_id.eq.${userId},destinatario_id.eq.${userId}`)
        .order('criado_em', { ascending: false })

      const mensagens = (data as unknown as Mensagem[]) || []

      // Agrupa por "outro utilizador", mantendo só a mensagem mais recente
      // de cada conversa (a lista já vem ordenada da mais recente para a
      // mais antiga, por isso a primeira ocorrência de cada par é a última).
      const porOutroUser = new Map<string, Conversa>()
      const naoLidasPorUser = new Map<string, number>()

      for (const m of mensagens) {
        const outroUserId = m.remetente_id === userId ? m.destinatario_id : m.remetente_id
        if (m.destinatario_id === userId && !m.lida) {
          naoLidasPorUser.set(outroUserId, (naoLidasPorUser.get(outroUserId) || 0) + 1)
        }
        if (!porOutroUser.has(outroUserId)) {
          porOutroUser.set(outroUserId, {
            chave: `direta-${outroUserId}`,
            tipo: 'direta',
            href: `/mensagens/${outroUserId}`,
            nome: 'Utilizador',
            ultimaMensagem: m.conteudo,
            ultimaData: m.criado_em,
            naoLidas: 0,
          })
        }
      }

      const idsOutros = [...porOutroUser.keys()]
      if (idsOutros.length > 0) {
        const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', idsOutros)
        const mapaPerfis = indexarPorUserId(perfis)
        for (const [id, conversa] of porOutroUser) {
          conversa.nome = mapaPerfis.get(id)?.nome_exibicao || t('prod.utilizador')
          conversa.naoLidas = naoLidasPorUser.get(id) || 0
        }
      }

      const [conversasCooperativa, conversasComunidade] = await Promise.all([
        carregarConversasGrupo(supabase, minhasCooperativas, 'mensagens_cooperativa', 'cooperativa_id', userId, t('msg.tu')),
        carregarConversasGrupo(supabase, minhasComunidades, 'mensagens_comunidade', 'comunidade_id', userId, t('msg.tu')),
      ])

      const todas = [...porOutroUser.values(), ...conversasCooperativa, ...conversasComunidade].sort(
        (a, b) => new Date(b.ultimaData).getTime() - new Date(a.ultimaData).getTime()
      )

      setConversas(todas)
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <p>{t('msg.aCarregar')}</p>

  const destinoCooperativa = destinoFalarCom('cooperativa', cooperativas)
  const destinoComunidade = destinoFalarCom('comunidade', comunidades)

  return (
    <section className="forum-topico-detalhe">
      <h1>{t('msg.titulo')}</h1>
      <p>{t('msg.subtitulo')}</p>

      {(destinoCooperativa || destinoComunidade) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          {destinoCooperativa && (
            <a href={destinoCooperativa} className="btn btn-secondary" style={{ display: 'inline-block' }}>
              {t('msg.falarComCooperativa')}
            </a>
          )}
          {destinoComunidade && (
            <a href={destinoComunidade} className="btn btn-secondary" style={{ display: 'inline-block' }}>
              {t('msg.falarComComunidade')}
            </a>
          )}
        </div>
      )}

      {conversas.length === 0 && (
        <p className="empty-state">
          {t('msg.semConversas')}
        </p>
      )}

      <ul className="forum-lista-respostas">
        {conversas.map((conversa) => (
          <li key={conversa.chave} className="forum-resposta">
            <a href={conversa.href} style={{ display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
                <strong>
                  {conversa.nome}
                  {conversa.tipo !== 'direta' && (
                    <span className="forum-categoria-badge" style={{ marginLeft: '0.5rem' }}>
                      {conversa.tipo === 'cooperativa' ? t('msg.tipoCooperativa') : t('msg.tipoComunidade')}
                    </span>
                  )}
                </strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
                  {formatarDataHora(conversa.ultimaData, idioma)}
                </span>
              </div>
              <p style={{ margin: '0.2rem 0 0', color: 'var(--texto-suave)' }}>
                {conversa.ultimaMensagem.length > 80
                  ? conversa.ultimaMensagem.slice(0, 80) + '…'
                  : conversa.ultimaMensagem}
              </p>
              {conversa.naoLidas > 0 && (
                <span className="forum-categoria-badge" style={{ marginTop: '0.3rem', display: 'inline-block' }}>
                  {conversa.naoLidas} {t('msg.novas')}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
