'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import QuadroPedidos from '@/components/QuadroPedidos'

const CATEGORIAS = [
  'Madeira', 'Têxtil', 'Plástico', 'Metal', 'Vidro', 'Orgânico', 'Papel/Cartão', 'Eletrónica', 'Sementes', 'Outro',
]

const CATEGORIAS_PEDIDOS = CATEGORIAS.map((c) => ({ valor: c, nome: c }))

export default function PedidosRoteiroPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [mostrarPedido, setMostrarPedido] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      setUserId(userData.user?.id || null)
    }
    carregar()
  }, [])

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <div>
          <h1>{t('qp.pedidosComunidade')}</h1>
          <p>Materiais que a comunidade precisa — se tiveres o que procuram, responde diretamente.</p>
        </div>
        <div className="botoes-acao-grupo">
          <button
            className="btn btn-secondary"
            style={{ borderColor: 'var(--terra)', color: 'var(--terra)' }}
            onClick={() => setMostrarPedido(!mostrarPedido)}
          >
            {mostrarPedido ? t('roteiro.cancelar') : t('roteiro.pedirMaterial')}
          </button>
          <a href="/cadeia-circular" className="btn btn-secondary">Voltar ao Roteiro de Materiais</a>
        </div>
      </div>

      <QuadroPedidos
        tabela="pedidos_circular"
        categorias={CATEGORIAS_PEDIDOS}
        userId={userId}
        aberto={mostrarPedido}
        onFecharForm={() => setMostrarPedido(false)}
        tipoNotificacao="resposta_pedido_circular"
        linkNotificacao="/cadeia-circular"
        placeholderTitulo={t('qp.placeholderPedidoCircular')}
      />
    </section>
  )
}
