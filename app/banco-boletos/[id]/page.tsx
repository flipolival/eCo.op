'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { obterSaldoAtual, SALDO_MINIMO } from '@/lib/boletos'
import type { ServicoBoleto } from '@/lib/supabase'

export default function ServicoDetalhePage() {
  const router = useRouter()
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [servico, setServico] = useState<ServicoBoleto | null>(null)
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
      router.push('/login')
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
      titulo: 'Novo pedido de troca no Banco de Boletos',
      mensagem: `Alguém pediu ${horas}h do teu serviço "${servico.titulo}".`,
      link: '/banco-boletos/trocas',
    })

    setEnviado(true)
    setAEnviar(false)
  }

  if (loading) return <p>{t('segmao.aCarregar')}</p>
  if (!servico) return <p>{t('bsd.naoEncontrado')}</p>

  const custoTotal = (parseFloat(horas) || 0) * servico.boletos_por_hora

  return (
    <section className="produto-detalhe-pagina">
      <h1>{servico.titulo}</h1>
      <p className="produto-local">Por: {servico.perfis?.nome_exibicao || 'Utilizador'}</p>
      <p className="produto-preco">{servico.boletos_por_hora} boletos / hora</p>
      {servico.descricao && <p>{servico.descricao}</p>}

      {userId === servico.user_id ? (
        <p className="form-mensagem">{t('bsd.proprioServico')}</p>
      ) : enviado ? (
        <p className="form-mensagem">
          {t('bsd.pedidoEnviado')}
        </p>
      ) : (
        <form onSubmit={pedirTroca} className="form produtor-box">
          <h2>{t('bsd.pedirServico')}</h2>
          <label>
            {t('bsd.quantasHoras')}
            <input type="number" step="0.5" min="0.5" value={horas} onChange={(e) => setHoras(e.target.value)} required />
          </label>
          <p>Custo total: <strong>{custoTotal.toFixed(2)} boletos</strong></p>
          <label>
            Mensagem (opcional)
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} placeholder={t('bsd.placeholderMensagem')} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar}>
            {aEnviar ? t('negocio.emConstrucao.aEnviar') : 'Pedir troca'}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
