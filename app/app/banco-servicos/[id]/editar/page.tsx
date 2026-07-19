'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import SeletorDisponibilidadeSemanal, {
  slotsSemanaVazios,
  type SlotsSemana,
} from '@/components/SeletorDisponibilidadeSemanal'

const CATEGORIAS = [
  { valor: 'criancas', nome: 'Cuidar de crianças' },
  { valor: 'idosos', nome: 'Cuidar de idosos' },
  { valor: 'animais', nome: 'Cuidar de animais' },
  { valor: 'aulas', nome: 'Aulas / explicações' },
  { valor: 'jardinagem', nome: 'Jardinagem' },
  { valor: 'informatica', nome: 'Informática' },
  { valor: 'outro', nome: 'Outro' },
]

export default function EditarServicoPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [naoAutorizado, setNaoAutorizado] = useState(false)

  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('criancas')
  const [descricao, setDescricao] = useState('')
  const [horasSemana, setHorasSemana] = useState('0')
  const [minutosSemana, setMinutosSemana] = useState('0')
  const [ativo, setAtivo] = useState(true)
  const [slots, setSlots] = useState<SlotsSemana>(slotsSemanaVazios())
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }

      const { data: servico } = await supabase
        .from('boletos_servicos')
        .select('*')
        .eq('id', params.id)
        .maybeSingle()

      if (!servico || servico.user_id !== userData.user.id) {
        setNaoAutorizado(true)
        setLoading(false)
        return
      }

      setTitulo(servico.titulo)
      setCategoria(servico.categoria)
      setDescricao(servico.descricao || '')
      setHorasSemana(String(servico.disponibilidade_horas || 0))
      setMinutosSemana(String(servico.disponibilidade_minutos || 0))
      setAtivo(servico.ativo)

      const { data: slotsExistentes } = await supabase
        .from('boletos_disponibilidade')
        .select('*')
        .eq('servico_id', params.id)

      const novosSlots = slotsSemanaVazios()
      ;(slotsExistentes || []).forEach((s: any) => {
        novosSlots[s.dia_semana] = {
          ativo: true,
          horaInicio: s.hora_inicio.slice(0, 5),
          horaFim: s.hora_fim.slice(0, 5),
        }
      })
      setSlots(novosSlots)

      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setAGuardar(true)
    setErro('')

    const supabase = createClient()

    const { error } = await supabase
      .from('boletos_servicos')
      .update({
        titulo,
        categoria,
        descricao,
        disponibilidade_horas: parseInt(horasSemana) || 0,
        disponibilidade_minutos: parseInt(minutosSemana) || 0,
        ativo,
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', params.id)

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Substitui todo o horário: apaga o antigo e insere o novo
    await supabase.from('boletos_disponibilidade').delete().eq('servico_id', params.id)

    const slotsAtivos = Object.entries(slots)
      .filter(([, s]) => s.ativo)
      .map(([dia, s]) => ({
        servico_id: params.id,
        dia_semana: parseInt(dia),
        hora_inicio: s.horaInicio,
        hora_fim: s.horaFim,
      }))

    if (slotsAtivos.length > 0) {
      await supabase.from('boletos_disponibilidade').insert(slotsAtivos)
    }

    setAGuardar(false)
    router.push(`/banco-servicos/${params.id}`)
  }

  async function eliminarServico() {
    if (!window.confirm('Eliminar este serviço? Esta ação não pode ser desfeita.')) return

    const supabase = createClient()
    await supabase.from('boletos_servicos').delete().eq('id', params.id)
    router.push('/banco-servicos')
  }

  if (loading) return <p>A carregar...</p>
  if (naoAutorizado) return <p>Não tens permissão para editar este serviço.</p>

  return (
    <section className="form-page">
      <h1>Editar serviço</h1>

      <form onSubmit={guardar} className="form">
        <label>
          Título do serviço
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        </label>
        <label>
          Categoria
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            {CATEGORIAS.map((c) => (
              <option key={c.valor} value={c.valor}>{c.nome}</option>
            ))}
          </select>
        </label>
        <div className="form-row">
          <label>
            Disponível por semana (horas)
            <input type="number" min="0" value={horasSemana} onChange={(e) => setHorasSemana(e.target.value)} />
          </label>
          <label>
            Disponível por semana (minutos)
            <input type="number" min="0" max="59" value={minutosSemana} onChange={(e) => setMinutosSemana(e.target.value)} />
          </label>
        </div>
        <label>
          Descrição
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>

        <SeletorDisponibilidadeSemanal slots={slots} onChange={setSlots} />

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
          Serviço ativo (visível para outros utilizadores)
        </label>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar alterações'}
          </button>
          <button type="button" className="btn btn-secondary" style={{ color: '#b5652a', borderColor: '#b5652a' }} onClick={eliminarServico}>
            Eliminar serviço
          </button>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
