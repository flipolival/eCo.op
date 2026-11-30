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

    // Os produtores são avisados pelo servidor (a RLS já não deixa o browser criar notificações).
    try {
      const resposta = await fetch('/api/notificar-procura-sem-resultado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termo: termo.trim() }),
      })
      if (!resposta.ok) {
        setEstado('erro')
        return
      }
      const dados = await resposta.json()
      setEstado(dados.avisados > 0 ? 'enviado' : 'sem_produtores')
    } catch {
      setEstado('erro')
    }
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
