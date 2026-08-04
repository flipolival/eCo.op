'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao } from '@/lib/notificacoes'
import { obterSaldoAtual, SALDO_MINIMO } from '@/lib/boletos'
import type { MaterialCircular } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

const NOMES_ETAPA: Record<string, string> = {
  materia_prima: 'Matéria-prima',
  transformacao: 'Transformação',
  reutilizacao: 'Reutilização de resíduos',
}

export default function MaterialCircularDetalhePage() {
  const { t } = useLocale()
  const NOMES_ETAPA_T: Record<string, string> = { materia_prima: t('roteiro.materiaPrima'), transformacao: t('roteiro.transformacao'), reutilizacao: t('roteiro.reutilizacao') }
  const params = useParams<{ id: string }>()
  const [material, setMaterial] = useState<MaterialCircular | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [aEliminar, setAEliminar] = useState(false)

  const [quantidadePedido, setQuantidadePedido] = useState('')
  const [metodoPagamento, setMetodoPagamento] = useState<'dinheiro' | 'boletos' | 'doacao'>('doacao')
  const [mensagemPedido, setMensagemPedido] = useState('')
  const [aPedir, setAPedir] = useState(false)
  const [pedidoEnviado, setPedidoEnviado] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      setUserId(userData.user?.id || null)

      const { data } = await supabase
        .from('materiais_circulares')
        .select('*')
        .eq('id', params.id)
        .maybeSingle()

      if (data) {
        const { data: perfil } = await supabase
          .from('perfis')
          .select('*')
          .eq('user_id', data.user_id)
          .maybeSingle()
        const materialCompleto = { ...(data as unknown as MaterialCircular), perfis: perfil || undefined }
        setMaterial(materialCompleto)
        setMetodoPagamento(
          materialCompleto.eh_doacao ? 'doacao' : materialCompleto.aceita_dinheiro ? 'dinheiro' : 'boletos'
        )
      } else {
        setMaterial(null)
      }
      setLoading(false)
    }
    carregar()
  }, [params.id])

  async function eliminar() {
    if (!material) return
    const confirmar = window.confirm('Tens a certeza que queres eliminar esta publicação?')
    if (!confirmar) return

    setAEliminar(true)
    const supabase = createClient()
    await supabase.from('materiais_circulares').update({ ativo: false }).eq('id', material.id)
    window.location.href = '/cadeia-circular'
  }

  async function handlePedir(e: React.FormEvent) {
    e.preventDefault()
    if (!material) return

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }

    setAPedir(true)
    setErro('')

    const quantidadeNum = quantidadePedido ? parseFloat(quantidadePedido) : null
    const custo = material.eh_doacao || !material.preco ? 0 : material.preco * (quantidadeNum || 1)

    if (metodoPagamento === 'boletos' && custo > 0) {
      const saldoAtual = await obterSaldoAtual(userData.user.id)
      if (saldoAtual - custo < SALDO_MINIMO) {
        setErro(
          `Este pedido deixaria o teu saldo em ${(saldoAtual - custo).toFixed(2)}β, abaixo do limite mínimo de ${SALDO_MINIMO}β.`
        )
        setAPedir(false)
        return
      }
    }

    const { error } = await supabase.from('trocas_circulares').insert({
      material_id: material.id,
      solicitante_id: userData.user.id,
      publicador_id: material.user_id,
      quantidade: quantidadeNum,
      metodo_pagamento: metodoPagamento,
      mensagem: mensagemPedido.trim() || null,
    })

    if (error) {
      setErro('Não foi possível enviar o pedido: ' + error.message)
      setAPedir(false)
      return
    }

    await enviarNotificacao({
      userId: material.user_id,
      tipo: 'pedido_troca_circular',
      titulo: 'Novo pedido no Roteiro de Materiais',
      mensagem: `Alguém pediu "${material.titulo}".`,
      link: '/cadeia-circular/trocas',
    })

    setPedidoEnviado(true)
    setAPedir(false)
  }

  if (loading) return <p>{t('rmd.aCarregar')}</p>
  if (!material) return <p>{t('rmd.naoEncontrado')}</p>

  const souAutor = userId && userId === material.user_id

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <div>
          <p className="forum-topico-categoria">
            {NOMES_ETAPA_T[material.etapa] || material.etapa} · {material.categoria}
          </p>
          <h1>{material.titulo}</h1>
        </div>
        <a href="/cadeia-circular" className="btn btn-secondary">{t('rmd.voltar')}</a>
      </div>

      {material.foto_url && (
        <img
          src={material.foto_url}
          alt={material.titulo}
          style={{ width: '100%', maxWidth: '420px', borderRadius: '8px', margin: '0.75rem 0' }}
        />
      )}

      <p className="produto-preco">
        {material.eh_doacao
          ? t('rmd.doacao')
          : material.preco != null
          ? material.aceita_dinheiro && material.aceita_boletos
            ? `${material.preco.toFixed(2)}€ ou ${material.preco.toFixed(2)}β`
            : material.aceita_boletos
            ? `${material.preco.toFixed(2)}β`
            : `${material.preco.toFixed(2)}€`
          : t('rmd.valorCombinar')}
      </p>
      {material.quantidade != null && (
        <p className="produto-quantidade">{t('rmd.quantidadeDisponivel')}: {material.quantidade} {material.unidade}</p>
      )}
      {material.variedade && <p className="produto-quantidade">Variedade: {material.variedade}</p>}
      {material.epoca_plantio && <p className="produto-quantidade">Época de plantio: {material.epoca_plantio}</p>}
      {material.localidade && <p className="produto-local">{t('rmd.localidade')}: {material.localidade}</p>}
      {material.descricao && <p>{material.descricao}</p>}

      <p className="produto-local" style={{ marginTop: '1rem' }}>
        {t('rmd.publicadoPor')}: <a href={`/utilizadores/${material.user_id}`}>{material.perfis?.nome_exibicao || t('rmd.utilizador')}</a>
      </p>
      {(material.perfis as any)?.cooperativa_nome && (material.perfis as any)?.cooperativa_confirmada && (
        <p style={{ fontSize: '0.85rem', color: 'var(--verde-oliva)' }}>{t('coop.rotulo')}: {(material.perfis as any).cooperativa_nome}</p>
      )}

      {souAutor ? (
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button className="btn btn-secondary" style={{ borderColor: '#c1633b', color: '#c1633b' }} onClick={eliminar} disabled={aEliminar}>
            {aEliminar ? t('rmd.aEliminar') : t('rmd.eliminarPublicacao')}
          </button>
        </div>
      ) : pedidoEnviado ? (
        <p className="form-mensagem" style={{ marginTop: '1.5rem' }}>
          {t('rmd.pedidoEnviado')}
        </p>
      ) : (
        <form onSubmit={handlePedir} className="form" style={{ marginTop: '1.5rem', maxWidth: '420px' }}>
          <h2 style={{ margin: 0 }}>{t('rmd.pedirMaterial')}</h2>

          <label>
            {t('rmd.quantidadeDesejada')}
            <input
              type="number"
              step="0.01"
              min="0"
              value={quantidadePedido}
              onChange={(e) => setQuantidadePedido(e.target.value)}
              placeholder={material.unidade}
            />
          </label>

          {!material.eh_doacao && material.aceita_dinheiro && material.aceita_boletos ? (
            <label>
              {t('rmd.formaPagamento')}
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                  <input
                    type="radio"
                    name="metodo_pagamento"
                    checked={metodoPagamento === 'dinheiro'}
                    onChange={() => setMetodoPagamento('dinheiro')}
                  />
                  {t('rmd.dinheiro')}
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                  <input
                    type="radio"
                    name="metodo_pagamento"
                    checked={metodoPagamento === 'boletos'}
                    onChange={() => setMetodoPagamento('boletos')}
                  />
                  {t('rmd.boletos')}
                </label>
              </div>
            </label>
          ) : (
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
              {t('rmd.pagamento')}: {material.eh_doacao ? t('rmd.doacaoGratis') : material.aceita_boletos ? t('rmd.boletos') : t('rmd.dinheiro')}
            </p>
          )}

          <label>
            {t('rmd.mensagemOpcional')}
            <textarea
              rows={3}
              value={mensagemPedido}
              onChange={(e) => setMensagemPedido(e.target.value)}
              placeholder={t('rmd.placeholderMensagem')}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={aPedir}>
            {aPedir ? t('rmd.aEnviar') : t('rmd.enviarPedido')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}

      {!souAutor && (
        <a href={`/mensagens/${material.user_id}`} className="btn btn-secondary" style={{ marginTop: '1rem', display: 'inline-block' }}>
          Ou envia uma mensagem direta
        </a>
      )}
    </section>
  )
}
