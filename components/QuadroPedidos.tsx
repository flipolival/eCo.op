'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarNotificacao, enviarNotificacaoNovidade } from '@/lib/notificacoes'
import NovaCategoriaGenerica from './NovaCategoriaGenerica'
import { pontoDentroDoPoligono } from '@/lib/geografia'
import type { PontoMapa } from '@/lib/supabase'

type Categoria = { valor: string; nome: string }

function centroide(pontos: PontoMapa[]): PontoMapa {
  const lat = pontos.reduce((soma, p) => soma + p.lat, 0) / pontos.length
  const lng = pontos.reduce((soma, p) => soma + p.lng, 0) / pontos.length
  return { lat, lng }
}

type Pedido = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  descricao: string | null
  ativo: boolean
  criado_em: string
  perfis?: { nome_exibicao?: string; regiao?: PontoMapa[] | null }
}

type Props = {
  tabela: 'pedidos_servicos' | 'pedidos_biblioteca'
  categorias: Categoria[]
  userId: string | null
  aberto: boolean
  onFecharForm: () => void
  tipoNotificacao: string
  linkNotificacao: string
  placeholderTitulo: string
  textoBotaoResponder?: string
  formularioOferta?: 'item_biblioteca' | 'servico'
  pesquisa?: string
  regiaoAtiva?: PontoMapa[] | null
  /** 'formulario' mostra só a caixa de criar pedido; 'lista' mostra só a
   * lista de pedidos da comunidade (e as respostas); 'ambos' (omissão)
   * mantém o comportamento antigo, tudo junto. */
  variant?: 'formulario' | 'lista' | 'ambos'
  /** Quando a variante 'lista' está numa posição diferente da 'formulario'
   * na página, muda este valor para forçar a lista a voltar a carregar
   * depois de um pedido novo ser criado noutro sítio da página. */
  refreshKey?: number
  onPedidoCriado?: () => void
  /** Nome da tabela de categorias e callback, para mostrar "+ Nova
   * categoria" junto ao campo Categoria do formulário de pedido. */
  tabelaCategorias?: string
  onCategoriaCriada?: (categoria: Categoria) => void
}

export default function QuadroPedidos({
  tabela,
  categorias,
  userId,
  aberto,
  onFecharForm,
  tipoNotificacao,
  linkNotificacao,
  placeholderTitulo,
  textoBotaoResponder = 'Responder',
  formularioOferta,
  pesquisa = '',
  regiaoAtiva = null,
  variant = 'ambos',
  refreshKey,
  onPedidoCriado,
  tabelaCategorias,
  onCategoriaCriada,
}: Props) {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [loading, setLoading] = useState(true)

  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aPublicar, setAPublicar] = useState(false)
  const [erro, setErro] = useState('')

  const [pedidoAResponder, setPedidoAResponder] = useState<string | null>(null)
  const [mensagemResposta, setMensagemResposta] = useState('')
  const [aResponder, setAResponder] = useState(false)
  const [respondidoA, setRespondidoA] = useState<string | null>(null)

  // Campos do formulário de oferta (equivalente a "Emprestar algo"),
  // usados quando formularioOferta === 'item_biblioteca'
  const [ofertaTitulo, setOfertaTitulo] = useState('')
  const [ofertaCategoria, setOfertaCategoria] = useState('')
  const [ofertaDescricao, setOfertaDescricao] = useState('')
  const [ofertaTaxaDesgaste, setOfertaTaxaDesgaste] = useState('0')
  const [ofertaTipoTaxa, setOfertaTipoTaxa] = useState('total')
  const [ofertaData, setOfertaData] = useState('')
  const [ofertaHora, setOfertaHora] = useState('')
  const [ofertaHoras, setOfertaHoras] = useState('1')

  async function carregarPedidos() {
    const supabase = createClient()
    const { data } = await supabase
      .from(tabela)
      .select('*')
      .eq('ativo', true)
      .order('criado_em', { ascending: false })

    let lista = (data as unknown as Pedido[]) || []
    const ids = [...new Set(lista.map((p) => p.user_id))]
    if (ids.length > 0) {
      const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', ids)
      const mapa = new Map((perfis || []).map((p: any) => [p.user_id, p]))
      lista = lista.map((p) => ({ ...p, perfis: mapa.get(p.user_id) }))
    }
    setPedidos(lista)
    setLoading(false)
  }

  useEffect(() => {
    carregarPedidos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (refreshKey !== undefined) {
      carregarPedidos()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  useEffect(() => {
    if (categoria === '' && categorias.length > 0) {
      setCategoria(categorias[0].valor)
    }
  }, [categorias, categoria])

  async function handleCriarPedido(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (!userId) {
      setErro('Precisas de iniciar sessão para pedir algo.')
      return
    }
    if (!titulo.trim()) {
      setErro('Descreve em poucas palavras o que precisas.')
      return
    }

    setAPublicar(true)
    const supabase = createClient()
    const { error } = await supabase.from(tabela).insert({
      user_id: userId,
      titulo: titulo.trim(),
      categoria: categoria || (categorias[0]?.valor ?? 'outro'),
      descricao: descricao.trim() || null,
    })
    setAPublicar(false)

    if (error) {
      setErro('Não foi possível publicar o pedido: ' + error.message)
      return
    }

    await enviarNotificacaoNovidade({
      categoria: tabela === 'pedidos_servicos' ? 'novos_servicos' : 'novos_itens_biblioteca',
      excluirUserId: userId,
      tipo: tabela === 'pedidos_servicos' ? 'pedido_servico_comunidade' : 'pedido_biblioteca_comunidade',
      titulo: tabela === 'pedidos_servicos' ? 'Novo pedido de ajuda' : 'Novo pedido na Biblioteca de Coisas',
      mensagem: `"${titulo.trim()}"`,
      link: tabela === 'pedidos_servicos' ? '/banco-servicos' : '/biblioteca',
    })

    setTitulo('')
    setDescricao('')
    await carregarPedidos()
    onFecharForm()
    onPedidoCriado?.()
  }

  async function handleMarcarResolvido(id: string) {
    const supabase = createClient()
    await supabase.from(tabela).update({ ativo: false }).eq('id', id)
    await carregarPedidos()
  }

  function iniciarResposta(pedido: Pedido) {
    setPedidoAResponder(pedido.id)
    if (formularioOferta === 'item_biblioteca' || formularioOferta === 'servico') {
      setOfertaTitulo(pedido.titulo)
      setOfertaCategoria(pedido.categoria)
      setOfertaDescricao(pedido.descricao || '')
      setOfertaTaxaDesgaste('0')
      setOfertaTipoTaxa('total')
      setOfertaData('')
      setOfertaHora('')
      setOfertaHoras('1')
    }
  }

  async function handleOferecerServico(pedido: Pedido) {
    if (!userId) {
      setErro('Precisas de iniciar sessão para responder.')
      return
    }
    if (!ofertaData || !ofertaHora) {
      setErro('Escolhe o dia e a hora em que podes ajudar.')
      return
    }
    const horasNum = parseFloat(ofertaHoras)
    if (!horasNum || horasNum <= 0) {
      setErro('Indica uma duração válida (em horas).')
      return
    }

    setAResponder(true)
    const supabase = createClient()

    // Título e categoria vêm diretamente do pedido (não são editáveis aqui)
    const { data: servicoNovo, error } = await supabase
      .from('boletos_servicos')
      .insert({
        user_id: userId,
        titulo: pedido.titulo,
        categoria: pedido.categoria,
        descricao: ofertaDescricao.trim() || null,
        boletos_por_hora: 10,
      })
      .select('*')
      .single()

    if (error || !servicoNovo) {
      setErro('Não foi possível publicar o serviço: ' + (error?.message || ''))
      setAResponder(false)
      return
    }

    const dataHoraTexto = `${ofertaData} às ${ofertaHora}`

    const { error: erroTroca } = await supabase.from('boletos_trocas').insert({
      servico_id: servicoNovo.id,
      prestador_id: userId,
      solicitante_id: pedido.user_id,
      horas: horasNum,
      mensagem: `Proposta de ajuda para ${dataHoraTexto} (${horasNum}h)${ofertaDescricao.trim() ? ': ' + ofertaDescricao.trim() : ''}. A duração pode ser renegociada.`,
      estado: 'pendente',
    })

    if (erroTroca) {
      setErro('Não foi possível enviar a proposta: ' + erroTroca.message)
      setAResponder(false)
      return
    }

    const { data: userData } = await supabase.auth.getUser()
    const { data: perfilRespondente } = await supabase
      .from('perfis')
      .select('nome_exibicao')
      .eq('user_id', userData.user?.id)
      .maybeSingle()

    await enviarNotificacao({
      userId: pedido.user_id,
      tipo: tipoNotificacao,
      titulo: `${perfilRespondente?.nome_exibicao || 'Alguém'} pode ajudar-te com "${pedido.titulo}"`,
      mensagem: `Propôs ajudar-te em ${dataHoraTexto}, por ${horasNum}h. Vê e responde em "As minhas trocas".`,
      link: '/banco-servicos/trocas',
    })

    setAResponder(false)
    setPedidoAResponder(null)
    setRespondidoA(pedido.id)
  }

  async function handleOferecerItem(pedido: Pedido) {
    if (!userId) {
      setErro('Precisas de iniciar sessão para responder.')
      return
    }
    if (!ofertaTitulo.trim()) {
      setErro('Dá um título ao item que estás a oferecer.')
      return
    }

    setAResponder(true)
    const supabase = createClient()

    const { error } = await supabase.from('biblioteca_itens').insert({
      user_id: userId,
      titulo: ofertaTitulo.trim(),
      categoria: ofertaCategoria || pedido.categoria,
      descricao: ofertaDescricao.trim() || null,
      taxa_desgaste: parseFloat(ofertaTaxaDesgaste) || 0,
      tipo_taxa: ofertaTipoTaxa,
    })

    if (error) {
      setErro('Não foi possível publicar o item: ' + error.message)
      setAResponder(false)
      return
    }

    const { data: userData } = await supabase.auth.getUser()
    const { data: perfilRespondente } = await supabase
      .from('perfis')
      .select('nome_exibicao')
      .eq('user_id', userData.user?.id)
      .maybeSingle()

    await enviarNotificacao({
      userId: pedido.user_id,
      tipo: tipoNotificacao,
      titulo: `${perfilRespondente?.nome_exibicao || 'Alguém'} tem "${ofertaTitulo.trim()}" para te emprestar`,
      mensagem: `Publicou o item na Biblioteca de Coisas, em resposta ao teu pedido "${pedido.titulo}".`,
      link: '/biblioteca',
    })

    setAResponder(false)
    setPedidoAResponder(null)
    setRespondidoA(pedido.id)
  }

  async function handleResponder(pedido: Pedido) {
    if (!userId) {
      setErro('Precisas de iniciar sessão para responder.')
      return
    }
    setAResponder(true)
    const supabase = createClient()

    const { data: userData } = await supabase.auth.getUser()
    const { data: perfilRespondente } = await supabase
      .from('perfis')
      .select('nome_exibicao')
      .eq('user_id', userData.user?.id)
      .maybeSingle()

    await enviarNotificacao({
      userId: pedido.user_id,
      tipo: tipoNotificacao,
      titulo: `${perfilRespondente?.nome_exibicao || 'Alguém'} respondeu ao teu pedido "${pedido.titulo}"`,
      mensagem: mensagemResposta.trim() || 'Tenho interesse em ajudar — contacta-me!',
      link: linkNotificacao,
    })

    setAResponder(false)
    setPedidoAResponder(null)
    setMensagemResposta('')
    setRespondidoA(pedido.id)
  }

  return (
    <div>
      {variant !== 'lista' && aberto && (
        <form onSubmit={handleCriarPedido} className="form dashboard-novo-produto" style={{ marginBottom: '1.5rem' }}>
          <label>
            O que precisas?
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder={placeholderTitulo}
              required
            />
          </label>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 200px' }}>
              Categoria
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                {categorias.map((c) => (
                  <option key={c.valor} value={c.valor}>{c.nome}</option>
                ))}
              </select>
            </label>
            {tabelaCategorias && onCategoriaCriada && (
              <NovaCategoriaGenerica tabela={tabelaCategorias} pequeno onCriada={onCategoriaCriada} />
            )}
          </div>
          <label>
            Mais detalhes (opcional)
            <textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={3}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aPublicar}>
            {aPublicar ? 'A publicar...' : 'Publicar pedido'}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}

      {variant !== 'formulario' && (() => {
        const pedidosFiltrados = pedidos
          .filter((p) => p.user_id !== userId)
          .filter((p) => {
            if (!pesquisa.trim()) return true
            const termo = pesquisa.trim().toLowerCase()
            return p.titulo.toLowerCase().includes(termo) || (p.descricao || '').toLowerCase().includes(termo)
          })
          .filter((p) => {
            if (!regiaoAtiva) return true
            const regiaoPerfil = p.perfis?.regiao
            if (!regiaoPerfil || regiaoPerfil.length < 3) return false
            return pontoDentroDoPoligono(centroide(regiaoPerfil), regiaoAtiva)
          })

        return (
      !loading && pedidosFiltrados.length > 0 && (
        <div style={{ margin: '1.5rem 0' }}>
          <h2>Pedidos da comunidade</h2>
          <div className="produtos-grid">
            {pedidosFiltrados.map((pedido) => (
              <div key={pedido.id} className="produto-card">
              <div className="produto-info">
                <p style={{ margin: 0, fontWeight: 600 }}>{pedido.titulo}</p>
                <p className="forum-topico-categoria">
                  {categorias.find((c) => c.valor === pedido.categoria)?.nome || pedido.categoria}
                </p>
                {pedido.descricao && (
                  <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>{pedido.descricao}</p>
                )}
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
                  Pedido por: <a href={`/utilizadores/${pedido.user_id}`}>{pedido.perfis?.nome_exibicao || 'Utilizador'}</a>
                </p>

                {userId === pedido.user_id ? (
                  <button
                    className="btn btn-secondary"
                    style={{ marginTop: '0.5rem' }}
                    onClick={() => handleMarcarResolvido(pedido.id)}
                  >
                    Marcar como resolvido
                  </button>
                ) : respondidoA === pedido.id ? (
                  <p className="form-mensagem" style={{ marginTop: '0.5rem' }}>Resposta enviada!</p>
                ) : pedidoAResponder === pedido.id ? (
                  formularioOferta === 'item_biblioteca' || formularioOferta === 'servico' ? (
                    <div style={{ marginTop: '0.5rem' }} className="form">
                      {formularioOferta === 'servico' ? (
                        <>
                          <label>
                            Título do serviço
                            <input value={pedido.titulo} disabled />
                          </label>
                          <label>
                            Categoria
                            <input
                              value={categorias.find((c) => c.valor === pedido.categoria)?.nome || pedido.categoria}
                              disabled
                            />
                          </label>
                        </>
                      ) : (
                        <>
                          <label>
                            Título do item
                            <input value={ofertaTitulo} onChange={(e) => setOfertaTitulo(e.target.value)} required />
                          </label>
                          <label>
                            Categoria
                            <select value={ofertaCategoria} onChange={(e) => setOfertaCategoria(e.target.value)}>
                              {categorias.map((c) => (
                                <option key={c.valor} value={c.valor}>{c.nome}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}
                      <label>
                        Descrição (opcional)
                        <textarea
                          value={ofertaDescricao}
                          onChange={(e) => setOfertaDescricao(e.target.value)}
                          rows={2}
                        />
                      </label>
                      {formularioOferta === 'servico' ? (
                        <>
                          <label>
                            Valor
                            <input value="10β / hora (fixo)" disabled />
                          </label>
                          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <label style={{ flex: '1 1 140px' }}>
                              Dia
                              <input type="date" value={ofertaData} onChange={(e) => setOfertaData(e.target.value)} required />
                            </label>
                            <label style={{ flex: '1 1 120px' }}>
                              Hora
                              <input type="time" value={ofertaHora} onChange={(e) => setOfertaHora(e.target.value)} required />
                            </label>
                            <label style={{ flex: '1 1 120px' }}>
                              Duração (horas)
                              <input
                                type="number"
                                min="0.5"
                                step="0.5"
                                value={ofertaHoras}
                                onChange={(e) => setOfertaHoras(e.target.value)}
                                required
                              />
                            </label>
                          </div>
                          <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
                            A duração é apenas uma proposta — pode ser renegociada com quem pediu antes de aceitarem.
                          </p>
                        </>
                      ) : (
                        <>
                          <label>
                            Taxa de desgaste (boletos)
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={ofertaTaxaDesgaste}
                              onChange={(e) => setOfertaTaxaDesgaste(e.target.value)}
                            />
                          </label>
                          <label>
                            Tipo de taxa
                            <select value={ofertaTipoTaxa} onChange={(e) => setOfertaTipoTaxa(e.target.value)}>
                              <option value="total">Total (por empréstimo)</option>
                              <option value="dia">Por dia</option>
                              <option value="semana">Por semana</option>
                              <option value="mes">Por mês</option>
                            </select>
                          </label>
                        </>
                      )}
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
                        <button
                          className="btn btn-primary"
                          onClick={() =>
                            formularioOferta === 'servico' ? handleOferecerServico(pedido) : handleOferecerItem(pedido)
                          }
                          disabled={aResponder}
                        >
                          {aResponder
                            ? 'A publicar...'
                            : formularioOferta === 'servico'
                              ? 'Publicar serviço e responder'
                              : 'Publicar item e responder'}
                        </button>
                        <button className="btn btn-secondary" onClick={() => setPedidoAResponder(null)}>
                          Cancelar
                        </button>
                      </div>
                      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
                    </div>
                  ) : (
                    <div style={{ marginTop: '0.5rem' }}>
                      <textarea
                        value={mensagemResposta}
                        onChange={(e) => setMensagemResposta(e.target.value)}
                        placeholder="Escreve uma mensagem para quem pediu (ex: como te contactar)"
                        rows={2}
                        style={{ width: '100%' }}
                      />
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
                        <button
                          className="btn btn-primary"
                          onClick={() => handleResponder(pedido)}
                          disabled={aResponder}
                        >
                          {aResponder ? 'A enviar...' : 'Enviar resposta'}
                        </button>
                        <button className="btn btn-secondary" onClick={() => setPedidoAResponder(null)}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <button
                    className="btn btn-secondary"
                    style={{ marginTop: '0.5rem' }}
                    onClick={() => iniciarResposta(pedido)}
                  >
                    {textoBotaoResponder}
                  </button>
                )}
              </div>
            </div>
            ))}
          </div>
        </div>
      )
        )
      })()}
    </div>
  )
}
