'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import type { ItemBiblioteca } from '@/lib/supabase'
import { calcularCustoEmprestimo, obterSaldoAtual, SALDO_MINIMO } from '@/lib/boletos'

export default function ItemDetalhePage() {
  const params = useParams<{ id: string }>()
  const [item, setItem] = useState<ItemBiblioteca | null>(null)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  const [dataInicio, setDataInicio] = useState('')
  const [dataPrevista, setDataPrevista] = useState('')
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
        .from('biblioteca_itens')
        .select('*')
        .eq('id', params.id)
        .maybeSingle()

      if (data) {
        const { data: perfil } = await supabase
          .from('perfis')
          .select('*')
          .eq('user_id', data.user_id)
          .maybeSingle()
        setItem({ ...(data as unknown as ItemBiblioteca), perfis: perfil || undefined })
      }
      setLoading(false)
    }
    carregar()
  }, [params.id])

  async function pedirEmprestimo(e: React.FormEvent) {
    e.preventDefault()
    if (!item) return

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }

    setAEnviar(true)
    setErro('')

    const custoTotal = calcularCustoEmprestimo(item.taxa_desgaste, item.tipo_taxa, dataInicio, dataPrevista)

    const saldoAtual = await obterSaldoAtual(userData.user.id)
    if (saldoAtual - custoTotal < SALDO_MINIMO) {
      setErro(
        `Este pedido deixaria o teu saldo em ${(saldoAtual - custoTotal).toFixed(2)}β, abaixo do limite mínimo de ${SALDO_MINIMO}β. Escolhe um período mais curto ou espera que o teu saldo suba.`
      )
      setAEnviar(false)
      return
    }

    const { error } = await supabase.from('biblioteca_emprestimos').insert({
      item_id: item.id,
      dono_id: item.user_id,
      requisitante_id: userData.user.id,
      data_inicio: dataInicio || null,
      data_prevista_devolucao: dataPrevista || null,
      mensagem: mensagem || null,
      taxa_desgaste: custoTotal,
    })

    if (error) {
      setErro(error.message)
      setAEnviar(false)
      return
    }

    await enviarNotificacao({
      userId: item.user_id,
      tipo: 'pedido_emprestimo',
      titulo: 'Novo pedido de empréstimo',
      mensagem: `Alguém quer pedir emprestado "${item.titulo}".`,
      link: '/biblioteca/emprestimos',
    })

    setEnviado(true)
    setAEnviar(false)
  }

  if (loading) return <p>A carregar...</p>
  if (!item) return <p>Item não encontrado.</p>

  return (
    <section className="produto-detalhe-pagina">
      <h1>{item.titulo}</h1>
      {item.foto_url && (
        <img
          src={item.foto_url}
          alt={item.titulo}
          style={{ width: '100%', maxWidth: '420px', borderRadius: '8px', margin: '0.75rem 0' }}
        />
      )}
      <p className="produto-local">
        Por: <a href={`/utilizadores/${item.user_id}`}>{item.perfis?.nome_exibicao || 'Utilizador'}</a>
      </p>
      <p className="produto-preco">
        {item.taxa_desgaste > 0
          ? `${item.taxa_desgaste}β${item.tipo_taxa === 'total' ? ' / empréstimo' : item.tipo_taxa === 'dia' ? ' / dia' : item.tipo_taxa === 'semana' ? ' / semana' : ' / mês'} (taxa de desgaste)`
          : 'Grátis'}
      </p>
      {item.descricao && <p>{item.descricao}</p>}

      {userId === item.user_id ? (
        <p className="form-mensagem">Este é o teu próprio item.</p>
      ) : !item.disponivel ? (
        <p className="form-mensagem">Este item não está disponível de momento.</p>
      ) : enviado ? (
        <p className="form-mensagem">
          Pedido enviado! Vais ser notificado quando o responsável responder.
        </p>
      ) : (
        <form onSubmit={pedirEmprestimo} className="form produtor-box">
          <h2>Pedir emprestado</h2>
          {item.tipo_taxa !== 'total' ? (
            <div className="form-row">
              <label>
                Data de início
                <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} required />
              </label>
              <label>
                Data prevista de devolução
                <input type="date" value={dataPrevista} onChange={(e) => setDataPrevista(e.target.value)} required />
              </label>
            </div>
          ) : (
            <label>
              Data prevista de devolução (opcional)
              <input type="date" value={dataPrevista} onChange={(e) => setDataPrevista(e.target.value)} />
            </label>
          )}
          {item.taxa_desgaste > 0 && (
            <p>
              Custo: <strong>{calcularCustoEmprestimo(item.taxa_desgaste, item.tipo_taxa, dataInicio, dataPrevista).toFixed(2)}β</strong>
              {' '}(taxa de desgaste, paga ao aceitares o empréstimo)
            </p>
          )}
          <label>
            Mensagem (opcional)
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder="Ex: para que precisas, quando podes ir buscar..." />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? 'A enviar...' : 'Pedir emprestado'}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
