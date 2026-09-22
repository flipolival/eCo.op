'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import QuadroPedidos from '@/components/QuadroPedidos'
import Link from 'next/link'

const CATEGORIAS_BASE = [
  { valor: 'ferramentas', nome: 'Ferramentas' },
  { valor: 'jardim', nome: 'Jardim' },
  { valor: 'cozinha', nome: 'Cozinha' },
  { valor: 'eletronica', nome: 'Eletrónica' },
  { valor: 'desporto', nome: 'Desporto' },
  { valor: 'casa-quarto', nome: 'Casa / quarto' },
  { valor: 'outro', nome: 'Outro' },
]

export default function PedidosBibliotecaPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [categorias, setCategorias] = useState(CATEGORIAS_BASE)
  const [mostrarForm, setMostrarForm] = useState(false)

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
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-primary" onClick={() => setMostrarForm(true)}>{t('qp.criarPedido')}</button>
          <Link href="/biblioteca" className="btn btn-secondary">{t('bib.titulo')}</Link>
        </div>
      </div>

      <QuadroPedidos
        variant="ambos"
        tabela="pedidos_biblioteca"
        categorias={categorias}
        userId={userId}
        aberto={mostrarForm}
        onFecharForm={() => setMostrarForm(false)}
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
