'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { obterSaldoAtual, SALDO_MINIMO } from '@/lib/boletos'
import type { ServicoBoleto, DisponibilidadeServico } from '@/lib/supabase'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export default function ServicoDetalhePage() {
  const params = useParams<{ id: string }>()
  const [servico, setServico] = useState<ServicoBoleto | null>(null)
  const [disponibilidade, setDisponibilidade] = useState<DisponibilidadeServico[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  const [horas, setHoras] = useState('1')
  const [mensagem, setMensagem] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (userData.user) setUserId(userData.user.id)

      const { data } = await supabase
        .from('boletos_servicos')
        .select('*')
        .eq('id', params.id)
        .maybeSingle()

      if (data) {
        const { data: perfil } = await supabase
          .from('perfis')
          .select('*')
          .eq('user_id', data.user_id)
          .maybeSingle()
        setServico({ ...(data as unknown as ServicoBoleto), perfis: perfil || undefined })

        const { data: slots } = await supabase
          .from('boletos_disponibilidade')
          .select('*')
          .eq('servico_id', params.id)
          .order('dia_semana')
        setDisponibilidade((slots as unknown as DisponibilidadeServico[]) || [])
      }
      setLoading(false)
    }
    carregar()
  }, [params.id])

  async function pedirTroca(e: React.FormEvent) {
    e.preventDefault()
    if (!servico) return

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }

    setAEnviar(true)
    setErro('')

    const custoPedido = parseFloat(horas) * servico.boletos_por_hora
    const saldoAtual = await obterSaldoAtual(userData.user.id)

    if (saldoAtual - custoPedido < SALDO_MINIMO) {
      setErro(
        `Este pedido deixaria o teu saldo em ${(saldoAtual - custoPedido).toFixed(2)}β, abaixo do limite mínimo de ${SALDO_MINIMO}β. Pede menos horas ou espera que o teu saldo suba.`
      )
      setAEnviar(false)
      return
    }

    const { error } = await supabase.from('boletos_trocas').insert({
      servico_id: servico.id,
      prestador_id: servico.user_id,
      solicitante_id: userData.user.id,
      horas: parseFloat(horas),
      mensagem: mensagem || null,
    })

    if (error) {
      setErro(error.message)
      setAEnviar(false)
      return
    }

    await enviarNotificacao({
      userId: servico.user_id,
      tipo: 'pedido_troca_boletos',
      titulo: 'Novo pedido de troca no Banco de Serviços',
      mensagem: `Alguém pediu ${horas}h do teu serviço "${servico.titulo}".`,
      link: '/banco-servicos/trocas',
    })

    setEnviado(true)
    setAEnviar(false)
  }

  if (loading) return <p>A carregar...</p>
  if (!servico) return <p>Serviço não encontrado.</p>

  const custoTotal = (parseFloat(horas) || 0) * servico.boletos_por_hora

  return (
    <section className="produto-detalhe-pagina">
      <h1>{servico.titulo}</h1>
      {servico.foto_url && (
        <img
          src={servico.foto_url}
          alt={servico.titulo}
          style={{ width: '100%', maxWidth: '420px', borderRadius: '8px', margin: '0.75rem 0' }}
        />
      )}
      <p className="produto-local">
        Por: <a href={`/utilizadores/${servico.user_id}`}>{servico.perfis?.nome_exibicao || 'Utilizador'}</a>
      </p>
      <p className="produto-preco">{servico.boletos_por_hora}β / hora</p>
      <p className="produto-quantidade">
        Disponibilidade total: {servico.disponibilidade_horas}h {servico.disponibilidade_minutos}min / semana
      </p>
      {servico.descricao && <p>{servico.descricao}</p>}

      {disponibilidade.length > 0 && (
        <div className="produtor-box">
          <h2>Horário disponível</h2>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {disponibilidade.map((slot) => (
              <li key={slot.id} style={{ padding: '0.3rem 0' }}>
                <strong>{DIAS[slot.dia_semana]}</strong>: {slot.hora_inicio.slice(0, 5)} - {slot.hora_fim.slice(0, 5)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {userId === servico.user_id ? (
        <p className="form-mensagem">Este é o teu próprio serviço.</p>
      ) : enviado ? (
        <p className="form-mensagem">
          Pedido enviado! Vais ser notificado quando o prestador responder.
        </p>
      ) : (
        <form onSubmit={pedirTroca} className="form produtor-box">
          <h2>Pedir este serviço</h2>
          <label>
            Quantas horas precisas?
            <input type="number" step="0.5" min="0.5" value={horas} onChange={(e) => setHoras(e.target.value)} required />
          </label>
          <p>Custo total: <strong>{custoTotal.toFixed(2)}β</strong></p>
          <label>
            Mensagem (opcional)
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder="Ex: disponibilidade, detalhes do pedido..." />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? 'A enviar...' : 'Pedir troca'}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
