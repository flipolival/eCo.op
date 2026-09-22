'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import QuadroPedidos from '@/components/QuadroPedidos'
import Link from 'next/link'

const CATEGORIAS_BASE = [
  { valor: 'criancas', nome: 'Cuidar de crianças' },
  { valor: 'idosos', nome: 'Cuidar de idosos' },
  { valor: 'animais', nome: 'Cuidar de animais' },
  { valor: 'aulas', nome: 'Aulas / explicações' },
  { valor: 'jardinagem', nome: 'Jardinagem' },
  { valor: 'informatica', nome: 'Informática' },
  { valor: 'boleias', nome: 'Boleias' },
  { valor: 'outro', nome: 'Outro' },
]

export default function PedidosBancoServicosPage() {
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
        .from('categorias_servicos')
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
          <p>Ajuda que a comunidade precisa — se puderes ajudar, responde diretamente.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-primary" onClick={() => setMostrarForm(true)}>{t('qp.criarPedido')}</button>
          <Link href="/banco-servicos" className="btn btn-secondary">{t('banco.titulo')}</Link>
        </div>
      </div>

      <QuadroPedidos
        variant="ambos"
        tabela="pedidos_servicos"
        categorias={categorias}
        userId={userId}
        aberto={mostrarForm}
        onFecharForm={() => setMostrarForm(false)}
        tipoNotificacao="resposta_pedido_servico"
        linkNotificacao="/banco-servicos"
        placeholderTitulo={t('qp.placeholderPedidoServico')}
        textoBotaoResponder={t('qp.possoAjudar')}
        formularioOferta="servico"
        tabelaCategorias="categorias_servicos"
        onCategoriaCriada={(nova) => setCategorias((prev) => [...prev, nova].sort((a, b) => a.nome.localeCompare(b.nome)))}
      />
    </section>
  )
}
