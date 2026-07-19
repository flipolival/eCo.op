'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'

export default function FormularioEncomenda({
  produtoId,
  produtorId,
  donoUserId,
  unidade,
  quantidadeDisponivel,
  aceitaDinheiro = true,
  aceitaBoletos = false,
  ehDoacao = false,
  preco,
}: {
  produtoId: string
  produtorId: string
  donoUserId?: string
  unidade: string
  quantidadeDisponivel: number
  aceitaDinheiro?: boolean
  aceitaBoletos?: boolean
  ehDoacao?: boolean
  preco?: number | null
}) {
  const metodoOmissao = ehDoacao ? 'doacao' : aceitaDinheiro ? 'dinheiro' : 'boletos'
  const [quantidade, setQuantidade] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [metodoPagamento, setMetodoPagamento] = useState<'dinheiro' | 'boletos' | 'doacao'>(metodoOmissao)
  const [aEnviar, setAEnviar] = useState(false)
  const [estado, setEstado] = useState<'inicial' | 'enviado' | 'erro' | 'sem_sessao'>('inicial')
  const [erro, setErro] = useState('')
  const [souODono, setSouODono] = useState(false)

  useEffect(() => {
    async function verificar() {
      if (!donoUserId) return
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (userData.user && userData.user.id === donoUserId) {
        setSouODono(true)
      }
    }
    verificar()
  }, [donoUserId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    const quantidadeNum = parseFloat(quantidade)
    if (quantidadeNum > quantidadeDisponivel) {
      setErro(`Só há ${quantidadeDisponivel} ${unidade} disponíveis.`)
      setEstado('erro')
      return
    }

    setAEnviar(true)

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      setEstado('sem_sessao')
      setAEnviar(false)
      return
    }

    if (donoUserId && userData.user.id === donoUserId) {
      setErro('Não podes fazer uma encomenda a ti próprio.')
      setEstado('erro')
      setAEnviar(false)
      return
    }

    const { error } = await supabase.from('encomendas').insert({
      produto_id: produtoId,
      produtor_id: produtorId,
      comprador_id: userData.user.id,
      quantidade: parseFloat(quantidade),
      mensagem: mensagem || null,
      metodo_pagamento: ehDoacao ? 'doacao' : metodoPagamento,
    })

    if (error) {
      setErro(error.message)
      setEstado('erro')
      setAEnviar(false)
      return
    }

    // Notifica o produtor da nova encomenda
    const { data: produtorDados } = await supabase
      .from('produtores')
      .select('user_id')
      .eq('id', produtorId)
      .maybeSingle()

    if (produtorDados) {
      await enviarNotificacao({
        userId: produtorDados.user_id,
        tipo: 'nova_encomenda',
        titulo: 'Nova encomenda recebida',
        mensagem: `Recebeste um pedido de ${quantidade} ${unidade}.`,
        link: '/produtor/encomendas',
      })
    }

    setEstado('enviado')
    setAEnviar(false)
  }

  if (souODono) {
    return (
      <div className="produtor-box">
        <h2>Fazer encomenda</h2>
        <p className="empty-state">Este é um dos teus próprios produtos — não podes encomendá-lo a ti próprio.</p>
      </div>
    )
  }

  if (quantidadeDisponivel <= 0) {
    return (
      <div className="produtor-box">
        <h2>Fazer encomenda</h2>
        <p className="empty-state">Este produto está esgotado de momento.</p>
      </div>
    )
  }

  if (estado === 'enviado') {
    return (
      <p className="form-mensagem">
        Encomenda enviada! O produtor foi notificado e vai entrar em contacto para combinar entrega e pagamento.
      </p>
    )
  }

  return (
    <div className="produtor-box">
      <h2>Fazer encomenda</h2>
      <form onSubmit={handleSubmit} className="form">
        <label>
          Quantidade ({unidade}) — {quantidadeDisponivel} disponíveis
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={quantidadeDisponivel}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            required
          />
        </label>
        <label>
          Mensagem para o produtor (opcional)
          <textarea
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            placeholder="Ex: preferência de dia para recolha, alguma questão..."
          />
        </label>
        {ehDoacao ? (
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
            Este produto é uma doação — não é necessário pagamento.
          </p>
        ) : aceitaDinheiro && aceitaBoletos ? (
          <label>
            Forma de pagamento
            <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="radio"
                  name="metodo_pagamento"
                  checked={metodoPagamento === 'dinheiro'}
                  onChange={() => setMetodoPagamento('dinheiro')}
                />
                Dinheiro (€){preco != null && ` — ${preco}€`}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="radio"
                  name="metodo_pagamento"
                  checked={metodoPagamento === 'boletos'}
                  onChange={() => setMetodoPagamento('boletos')}
                />
                Boletos{preco != null && ` — ${preco} boletos`}
              </label>
            </div>
          </label>
        ) : (
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
            Pagamento em {aceitaBoletos ? 'boletos' : 'dinheiro'}{preco != null && ` — ${preco}${aceitaBoletos ? ' boletos' : '€'}`}.
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={aEnviar}>
          {aEnviar ? 'A enviar...' : 'Pedir encomenda'}
        </button>
        {estado === 'sem_sessao' && (
          <p className="form-mensagem">
            Precisas de <a href="/login">iniciar sessão</a> para fazer uma encomenda.
          </p>
        )}
        {estado === 'erro' && (
          <p className="form-mensagem form-mensagem--erro">{erro}</p>
        )}
      </form>
    </div>
  )
}
