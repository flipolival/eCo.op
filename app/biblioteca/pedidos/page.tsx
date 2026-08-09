'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import QuadroPedidos from '@/components/QuadroPedidos'
import NovaCategoriaGenerica from '@/components/NovaCategoriaGenerica'

const CATEGORIAS_BASE = [
  { valor: 'ferramentas', nome: 'Ferramentas' },
  { valor: 'jardim', nome: 'Jardim' },
  { valor: 'cozinha', nome: 'Cozinha' },
  { valor: 'eletronica', nome: 'Eletrónica' },
  { valor: 'desporto', nome: 'Desporto' },
  { valor: 'outro', nome: 'Outro' },
]

export default function PedidosBibliotecaPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [categorias, setCategorias] = useState(CATEGORIAS_BASE)
  const [mostrarPedido, setMostrarPedido] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      setUserId(userData.user?.id || null)

      const { data: categoriasDb } = await supabase
        .from('categorias_biblioteca')
        .select('valor, nome')
        .order('nome')
      if (categoriasDb && categoriasDb.length > 0) {
        setCategorias(categoriasDb)
      }
    }
    carregar()
  }, [])

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <div>
          <h1>{t('qp.pedidosComunidade')}</h1>
          <p>Coisas que a comunidade precisa emprestadas — se tiveres o que procuram, responde diretamente.</p>
        </div>
        <div className="botoes-acao-grupo">
          <button
            className="btn btn-secondary"
            style={{ borderColor: 'var(--terra)', color: 'var(--terra)' }}
            onClick={() => setMostrarPedido(!mostrarPedido)}
          >
            {mostrarPedido ? t('bib.cancelar') : t('bib.pedirAlgo')}
          </button>
          <a href="/biblioteca" className="btn btn-secondary">{t('bib.titulo')}</a>
        </div>
      </div>

      <QuadroPedidos
        tabela="pedidos_biblioteca"
        categorias={categorias}
        userId={userId}
        aberto={mostrarPedido}
        onFecharForm={() => setMostrarPedido(false)}
        tipoNotificacao="resposta_pedido_biblioteca"
        linkNotificacao="/biblioteca"
        placeholderTitulo={t('qp.placeholderPedidoBiblioteca')}
        textoBotaoResponder={t('qp.tenhoIsto')}
        formularioOferta="item_biblioteca"
        tabelaCategorias="categorias_biblioteca"
        onCategoriaCriada={(nova) => setCategorias((prev) => [...prev, nova].sort((a, b) => a.nome.localeCompare(b.nome)))}
      />
    </section>
  )
}
