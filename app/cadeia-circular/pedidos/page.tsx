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
  const [mostrarForm, setMostrarForm] = useState(false)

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
        <button className="btn btn-primary" onClick={() => setMostrarForm(true)}>{t('qp.criarPedido')}</button>
      </div>

      <QuadroPedidos
        variant="ambos"
        tabela="pedidos_circular"
        categorias={CATEGORIAS_PEDIDOS}
        userId={userId}
        aberto={mostrarForm}
        onFecharForm={() => setMostrarForm(false)}
        tipoNotificacao="resposta_pedido_circular"
        linkNotificacao="/cadeia-circular"
        placeholderTitulo={t('qp.placeholderPedidoCircular')}
      />
    </section>
  )
}
