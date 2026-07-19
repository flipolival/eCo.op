'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { ItemBiblioteca } from '@/lib/supabase'

const CATEGORIAS: Record<string, string> = {
  ferramentas: 'Ferramentas',
  jardim: 'Jardim',
  cozinha: 'Cozinha',
  eletronica: 'Eletrónica',
  desporto: 'Desporto',
  outro: 'Outro',
}

export default function MeusItensPage() {
  const [itens, setItens] = useState<ItemBiblioteca[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data } = await supabase
        .from('biblioteca_itens')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setItens((data as unknown as ItemBiblioteca[]) || [])
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>A carregar...</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>Os meus itens</h1>
        <a href="/biblioteca" className="btn btn-secondary">Voltar à Biblioteca de Coisas</a>
      </div>

      {itens.length === 0 && (
        <p className="empty-state">Ainda não publicaste nenhum item.</p>
      )}

      <ul className="dashboard-produtos-lista">
        {itens.map((item) => (
          <li key={item.id}>
            <div>
              <strong>{item.titulo}</strong> · {CATEGORIAS[item.categoria] || item.categoria}
              <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                {item.taxa_desgaste > 0 ? `${item.taxa_desgaste}β/empréstimo` : 'Grátis'} ·{' '}
                {item.disponivel ? 'Disponível' : 'Indisponível'}
              </p>
            </div>
            <a href={`/biblioteca/${item.id}/editar`} className="btn btn-secondary">
              Editar
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
