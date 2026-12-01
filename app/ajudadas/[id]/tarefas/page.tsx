'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { TarefaJeira } from '@/lib/supabase'
import {
  alternarTarefaJeira,
  criarTarefaJeira,
  eliminarTarefaJeira,
  listarTarefasJeira,
  obterProjetoJeira,
} from '@/lib/jeira'

export default function GerirTarefasJeiraPage() {
  const router = useRouter()
  const { t } = useLocale()
  const params = useParams<{ id: string }>()

  const [podeEditar, setPodeEditar] = useState<boolean | null>(null)
  const [titulo, setTitulo] = useState('')
  const [tarefas, setTarefas] = useState<TarefaJeira[]>([])
  const [novaTarefa, setNovaTarefa] = useState('')
  const [loading, setLoading] = useState(true)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      router.push('/login')
      return
    }

    const projeto = await obterProjetoJeira(supabase, params.id)
    if (!projeto || projeto.criado_por !== userData.user.id) {
      setPodeEditar(false)
      setLoading(false)
      return
    }
    setPodeEditar(true)
    setTitulo(projeto.titulo)
    setTarefas(await listarTarefasJeira(supabase, params.id))
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carrega dados; o setState só corre depois dos await
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  async function adicionarTarefa(e: React.FormEvent) {
    e.preventDefault()
    if (!novaTarefa.trim()) return
    const supabase = createClient()
    await criarTarefaJeira(supabase, params.id, novaTarefa)
    setNovaTarefa('')
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  async function alternarTarefa(tarefaId: string, concluidaAtual: boolean) {
    const supabase = createClient()
    await alternarTarefaJeira(supabase, tarefaId, !concluidaAtual)
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  async function apagarTarefa(tarefaId: string) {
    const supabase = createClient()
    await eliminarTarefaJeira(supabase, tarefaId)
    setTarefas(await listarTarefasJeira(supabase, params.id))
  }

  if (loading) return <p>{t('jeira.aCarregar')}</p>
  if (!podeEditar) return <p>{t('jeira.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('jeira.gerirTarefas')}{titulo ? ` — ${titulo}` : ''}</h1>

      <ul style={{ listStyle: 'none', padding: 0 }}>
        {tarefas.map((tarefa) => (
          <li key={tarefa.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0' }}>
            <input type="checkbox" checked={tarefa.concluida} onChange={() => alternarTarefa(tarefa.id, tarefa.concluida)} style={{ width: 'auto' }} />
            <span style={{ flex: 1, textDecoration: tarefa.concluida ? 'line-through' : undefined }}>{tarefa.titulo}</span>
            <button type="button" className="btn-ghost" onClick={() => apagarTarefa(tarefa.id)}>{t('jeira.eliminarTarefa')}</button>
          </li>
        ))}
      </ul>
      <form onSubmit={adicionarTarefa} className="form" style={{ flexDirection: 'row', gap: '0.5rem', alignItems: 'flex-end' }}>
        <label style={{ flex: 1 }}>
          {t('jeira.novaTarefa')}
          <input value={novaTarefa} onChange={(e) => setNovaTarefa(e.target.value)} placeholder={t('jeira.placeholderTarefa')} />
        </label>
        <button type="submit" className="btn btn-secondary">{t('jeira.adicionar')}</button>
      </form>

      <a href={`/ajudadas/${params.id}`} className="btn btn-secondary" style={{ marginTop: '1.5rem' }}>{t('jeira.verProjeto')}</a>
    </section>
  )
}
