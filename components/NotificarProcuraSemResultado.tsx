'use client'

import { useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { createClient } from '@/lib/supabase'
import type { TipoProduto } from '@/lib/categorias'

// Texto de "sem resultados" adequado ao separador do Mercado em que se pesquisou
const TEXTO_NAO_ENCONTRADO: Record<TipoProduto, string> = {
  produtos: 'naoEncontrado.produto',
  servicos: 'naoEncontrado.servico',
  'segunda-mao': 'naoEncontrado.segundaMao',
}

export default function NotificarProcuraSemResultado({
  termo,
  tipoMercado = 'produtos',
}: {
  termo: string
  tipoMercado?: TipoProduto
}) {
  const { t } = useLocale()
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
    return <p className="form-mensagem">{t('naoEncontrado.obrigado')}</p>
  }

  if (estado === 'sem_produtores') {
    return (
      <p className="form-mensagem">
        {t('naoEncontrado.semProdutores')}
      </p>
    )
  }

  return (
    <div className="empty-state">
      <p>{t(TEXTO_NAO_ENCONTRADO[tipoMercado])} &quot;{termo}&quot;.</p>
      <button className="btn btn-secondary" onClick={handleNotificar} disabled={estado === 'a_enviar'}>
        {estado === 'a_enviar' ? t('naoEncontrado.aAvisar') : t('naoEncontrado.avisar')}
      </button>
      {estado === 'erro' && (
        <p className="form-mensagem form-mensagem--erro">
          {t('naoEncontrado.erro')}
        </p>
      )}
    </div>
  )
}
