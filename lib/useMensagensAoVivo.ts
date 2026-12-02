'use client'

import { useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase'

type ComIdEData = { id: string; criado_em: string }

/** Junta mensagens novas às atuais, sem repetir ids, por ordem de data. */
export function juntarMensagens<T extends ComIdEData>(atuais: T[], novas: T[]): T[] {
  if (novas.length === 0) return atuais
  const porId = new Map(atuais.map((m) => [m.id, m]))
  let mudou = false
  for (const m of novas) {
    if (!porId.has(m.id)) {
      porId.set(m.id, m)
      mudou = true
    }
  }
  if (!mudou) return atuais
  return [...porId.values()].sort((a, b) => a.criado_em.localeCompare(b.criado_em))
}

/**
 * Mantém um chat atualizado sem recarregar a página:
 *  1. Supabase Realtime: cada mensagem nova chega na hora (respeita a RLS);
 *  2. reserva: ao fim de `intervaloMs`, ao voltar ao separador e ao recuperar o
 *     foco, vai buscar o que falta. Cobre o caso de o Realtime não estar ativo
 *     para a tabela (ver migration_realtime_mensagens.sql) ou de a ligação cair.
 * Como o pedido de reserva só corre com o separador visível, não gasta bateria
 * nem pedidos em segundo plano.
 */
export function useMensagensAoVivo<T extends ComIdEData>({
  ativo,
  canal,
  tabela,
  filtro,
  buscarNovas,
  aoReceber,
  filtroAtualizacao,
  aoAtualizar,
  intervaloMs = 20000,
}: {
  ativo: boolean
  /** Nome único do canal (ex.: `chat-coop-<id>`). */
  canal: string
  tabela: string
  /** Filtro do Realtime para novas linhas, ex.: `cooperativa_id=eq.<id>`. */
  filtro: string
  /** Vai buscar à base de dados as mensagens posteriores à última que já se tem. */
  buscarNovas: () => Promise<T[]>
  aoReceber: (novas: T[]) => void
  /** Opcional: ouvir também alterações a linhas existentes (ex.: "lida"). */
  filtroAtualizacao?: string
  aoAtualizar?: (linha: T) => void
  intervaloMs?: number
}) {
  // Guardam sempre as funções mais recentes sem reiniciar a subscrição.
  const buscarRef = useRef(buscarNovas)
  const receberRef = useRef(aoReceber)
  const atualizarRef = useRef(aoAtualizar)
  useEffect(() => {
    buscarRef.current = buscarNovas
    receberRef.current = aoReceber
    atualizarRef.current = aoAtualizar
  })

  useEffect(() => {
    if (!ativo) return
    const supabase = createClient()
    let cancelado = false

    async function sincronizar() {
      if (document.visibilityState === 'hidden') return
      try {
        const novas = await buscarRef.current()
        if (!cancelado && novas.length > 0) receberRef.current(novas)
      } catch {
        // Falha de rede: tenta outra vez no próximo ciclo.
      }
    }

    let ligacao = supabase.channel(canal).on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: tabela, filter: filtro },
      (payload) => {
        if (!cancelado) receberRef.current([payload.new as T])
      }
    )
    if (filtroAtualizacao) {
      ligacao = ligacao.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: tabela, filter: filtroAtualizacao },
        (payload) => {
          if (!cancelado) atualizarRef.current?.(payload.new as T)
        }
      )
    }
    ligacao.subscribe()

    const intervalo = setInterval(sincronizar, intervaloMs)
    document.addEventListener('visibilitychange', sincronizar)
    window.addEventListener('focus', sincronizar)

    return () => {
      cancelado = true
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', sincronizar)
      window.removeEventListener('focus', sincronizar)
      void supabase.removeChannel(ligacao)
    }
  }, [ativo, canal, tabela, filtro, filtroAtualizacao, intervaloMs])
}
