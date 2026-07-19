'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { ServicoBoleto } from '@/lib/supabase'

const CATEGORIAS: Record<string, string> = {
  criancas: 'Cuidar de crianças',
  idosos: 'Cuidar de idosos',
  animais: 'Cuidar de animais',
  aulas: 'Aulas / explicações',
  jardinagem: 'Jardinagem',
  informatica: 'Informática',
  outro: 'Outro',
}

export default function MeusServicosPage() {
  const [servicos, setServicos] = useState<ServicoBoleto[]>([])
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
        .from('boletos_servicos')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })

      setServicos((data as unknown as ServicoBoleto[]) || [])
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>A carregar...</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>Os meus serviços</h1>
        <a href="/banco-servicos" className="btn btn-secondary">Voltar ao Banco de Serviços</a>
      </div>

      {servicos.length === 0 && (
        <p className="empty-state">Ainda não publicaste nenhum serviço.</p>
      )}

      <ul className="dashboard-produtos-lista">
        {servicos.map((servico) => (
          <li key={servico.id}>
            <div>
              <strong>{servico.titulo}</strong> · {CATEGORIAS[servico.categoria] || servico.categoria}
              <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                {servico.disponibilidade_horas}h {servico.disponibilidade_minutos}min / semana ·{' '}
                {servico.ativo ? 'Ativo' : 'Inativo'}
              </p>
            </div>
            <a href={`/banco-servicos/${servico.id}/editar`} className="btn btn-secondary">
              Editar
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
