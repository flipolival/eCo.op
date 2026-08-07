'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { useLocale } from '@/lib/i18n'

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
  quantidadeDisponivel: number | null
  aceitaDinheiro?: boolean
  aceitaBoletos?: boolean
  ehDoacao?: boolean
  preco?: number | null
}) {
  const { t } = useLocale()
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
    if (quantidadeDisponivel != null && quantidadeNum > quantidadeDisponivel) {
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
      setErro(t('fenc.naoPodesTiProprio'))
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
        titulo: t('fenc.notifTitulo'),
        mensagem: `${t('fenc.notifMensagem')} ${quantidade} ${unidade}.`,
        link: '/produtor/encomendas',
      })
    }

    setEstado('enviado')
    setAEnviar(false)
  }

  if (souODono) {
    return (
      <div className="produtor-box">
        <h2>{t('fenc.fazerEncomenda')}</h2>
        <p className="empty-state">{t('fenc.proprioProduto')}</p>
      </div>
    )
  }

  if (quantidadeDisponivel != null && quantidadeDisponivel <= 0) {
    return (
      <div className="produtor-box">
        <h2>{t('fenc.fazerEncomenda')}</h2>
        <p className="empty-state">{t('fenc.esgotado')}</p>
      </div>
    )
  }

  if (estado === 'enviado') {
    return (
      <p className="form-mensagem">
        {t('fenc.enviada')}
      </p>
    )
  }

  return (
    <div className="produtor-box">
      <h2>{t('fenc.fazerEncomenda')}</h2>
      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('fenc.quantidade')} ({unidade})
          {quantidadeDisponivel != null && <> — {quantidadeDisponivel} {t('fenc.disponiveis')}</>}
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={quantidadeDisponivel != null ? quantidadeDisponivel : undefined}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            required
          />
        </label>
        <label>
          {t('fenc.mensagemProdutor')}
          <textarea
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            placeholder={t('fenc.placeholderMensagem')}
          />
        </label>
        {ehDoacao ? (
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
            {t('fenc.doacaoSemPagamento')}
          </p>
        ) : aceitaDinheiro && aceitaBoletos ? (
          <label>
            {t('fenc.formaPagamento')}
            <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="radio"
                  name="metodo_pagamento"
                  checked={metodoPagamento === 'dinheiro'}
                  onChange={() => setMetodoPagamento('dinheiro')}
                />
                {t('fenc.dinheiro')}{preco != null && ` — ${preco}€`}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="radio"
                  name="metodo_pagamento"
                  checked={metodoPagamento === 'boletos'}
                  onChange={() => setMetodoPagamento('boletos')}
                />
                {t('fenc.boletos')}{preco != null && ` — ${preco} ${t('fenc.boletos').toLowerCase()}`}
              </label>
            </div>
          </label>
        ) : (
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
            {t('fenc.pagamentoEm')} {aceitaBoletos ? t('fenc.boletos').toLowerCase() : t('fenc.dinheiro').toLowerCase()}{preco != null && ` — ${preco}${aceitaBoletos ? ' ' + t('fenc.boletos').toLowerCase() : '€'}`}.
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={aEnviar}>
          {aEnviar ? t('fenc.aEnviar') : t('fenc.pedirEncomenda')}
        </button>
        {estado === 'sem_sessao' && (
          <p className="form-mensagem">
            {t('fenc.precisas')} <a href="/login">{t('fenc.iniciarSessao')}</a> {t('fenc.paraFazerEncomenda')}
          </p>
        )}
        {estado === 'erro' && (
          <p className="form-mensagem form-mensagem--erro">{erro}</p>
        )}
      </form>
    </div>
  )
}
