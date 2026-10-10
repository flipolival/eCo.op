'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { TipoProduto } from '@/lib/categorias'

// Texto de "sem resultados" adequado ao separador do Mercado em que se pesquisou
const TEXTO_NAO_ENCONTRADO: Record<TipoProduto, string> = {
  produtos: 'Não encontrámos nenhum produto para',
  servicos: 'Não encontrámos nenhum serviço para',
  'segunda-mao': 'Não encontrámos nenhum artigo em segunda mão para',
}

export default function NotificarProcuraSemResultado({
  termo,
  tipoMercado = 'produtos',
}: {
  termo: string
  tipoMercado?: TipoProduto
}) {
  const [estado, setEstado] = useState<'inicial' | 'a_enviar' | 'enviado' | 'erro' | 'sem_produtores'>('inicial')

  async function handleNotificar() {
    setEstado('a_enviar')
    const supabase = createClient()

    const { data: userData } = await supabase.auth.getUser()
    if (userData.user) {
      await supabase.from('avisos_produtos').insert({
        termo: termo.trim().toLowerCase(),
        user_id: userData.user.id,
      })
    }

    const { data: produtoresInteressados, error } = await supabase
      .from('produtores')
      .select('user_id')
      .eq('aprovado', true)
      .eq('notificar_procura_sem_resultado', true)

    if (error) {
      setEstado('erro')
      return
    }

    if (!produtoresInteressados || produtoresInteressados.length === 0) {
      setEstado('sem_produtores')
      return
    }

    const notificacoes = produtoresInteressados.map((p: any) => ({
      user_id: p.user_id,
      tipo: 'procura_sem_resultado',
      titulo: 'Um cliente procurou um produto que não está disponível',
      mensagem: `Alguém pesquisou por "${termo}" e não encontrou nenhum produto correspondente.`,
      link: '/produtor/dashboard',
    }))

    const { error: erroInsercao } = await supabase.from('notificacoes').insert(notificacoes)

    if (erroInsercao) {
      setEstado('erro')
      return
    }

    setEstado('enviado')
  }

  if (estado === 'enviado') {
    return <p className="form-mensagem">Obrigado! Avisámos os produtores / prestadores interessados desta procura.</p>
  }

  if (estado === 'sem_produtores') {
    return (
      <p className="form-mensagem">
        Ainda não há produtores a receber este tipo de aviso, mas guardámos a tua procura para referência futura.
      </p>
    )
  }

  return (
    <div className="empty-state">
      <p>{TEXTO_NAO_ENCONTRADO[tipoMercado]} &quot;{termo}&quot;.</p>
      <button className="btn btn-secondary" onClick={handleNotificar} disabled={estado === 'a_enviar'}>
        {estado === 'a_enviar' ? 'A avisar...' : 'Avisar produtores desta procura'}
      </button>
      {estado === 'erro' && (
        <p className="form-mensagem form-mensagem--erro">
          Não foi possível enviar o aviso. Tenta novamente.
        </p>
      )}
    </div>
  )
}
