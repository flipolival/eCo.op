'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Mensagem } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { formatarDataHora } from '@/lib/formatarData'

type Conversa = {
  outroUserId: string
  outroNome: string
  ultimaMensagem: string
  ultimaData: string
  naoLidas: number
}

export default function MensagensPage() {
  const { t, idioma } = useLocale()
  const [conversas, setConversas] = useState<Conversa[]>([])
  const [membroCooperativa, setMembroCooperativa] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      const userId = userData.user.id

      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_confirmada, cooperativa_id')
        .eq('user_id', userId)
        .maybeSingle()
      setMembroCooperativa(!!(perfil?.cooperativa_confirmada && perfil?.cooperativa_id))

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
      let naoLidasPorUser = new Map<string, number>()

      for (const m of mensagens) {
        const outroUserId = m.remetente_id === userId ? m.destinatario_id : m.remetente_id
        if (m.destinatario_id === userId && !m.lida) {
          naoLidasPorUser.set(outroUserId, (naoLidasPorUser.get(outroUserId) || 0) + 1)
        }
        if (!porOutroUser.has(outroUserId)) {
          porOutroUser.set(outroUserId, {
            outroUserId,
            outroNome: 'Utilizador',
            ultimaMensagem: m.conteudo,
            ultimaData: m.criado_em,
            naoLidas: 0,
          })
        }
      }

      const idsOutros = [...porOutroUser.keys()]
      if (idsOutros.length > 0) {
        const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', idsOutros)
        const mapaPerfis = new Map((perfis || []).map((p: any) => [p.user_id, p]))
        for (const [id, conversa] of porOutroUser) {
          conversa.outroNome = mapaPerfis.get(id)?.nome_exibicao || 'Utilizador'
          conversa.naoLidas = naoLidasPorUser.get(id) || 0
        }
      }

      setConversas([...porOutroUser.values()])
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>{t('msg.aCarregar')}</p>

  return (
    <section className="forum-topico-detalhe">
      <h1>{t('msg.titulo')}</h1>
      <p>{t('msg.subtitulo')}</p>

      {membroCooperativa && (
        <a href="/perfil/cooperativa/mensagens" className="btn btn-secondary" style={{ marginBottom: '1rem', display: 'inline-block' }}>
          {t('coopmsg.falarComCooperativa')}
        </a>
      )}

      {conversas.length === 0 && (
        <p className="empty-state">
          {t('msg.semConversas')}
        </p>
      )}

      <ul className="forum-lista-respostas">
        {conversas.map((conversa) => (
          <li key={conversa.outroUserId} className="forum-resposta">
            <a href={`/mensagens/${conversa.outroUserId}`} style={{ display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <strong>{conversa.outroNome}</strong>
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
