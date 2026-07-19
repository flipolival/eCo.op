'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import type { MaterialCircular, PontoMapa } from '@/lib/supabase'

const NOMES_ETAPA: Record<string, string> = {
  materia_prima: 'Matéria-prima',
  transformacao: 'Transformação',
  reutilizacao: 'Reutilização de resíduos',
}

const ETAPAS = Object.entries(NOMES_ETAPA).map(([valor, nome]) => ({ valor, nome }))

const CATEGORIAS = [
  'Madeira', 'Têxtil', 'Plástico', 'Metal', 'Vidro', 'Orgânico', 'Papel/Cartão', 'Eletrónica', 'Outro',
]

export default function MinhasPublicacoesCadeiaCircularPage() {
  const [materiais, setMateriais] = useState<MaterialCircular[]>([])
  const [todosMateriais, setTodosMateriais] = useState<MaterialCircular[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null)
  const [edTitulo, setEdTitulo] = useState('')
  const [edCategoria, setEdCategoria] = useState('')
  const [edEtapa, setEdEtapa] = useState('')
  const [edAceitaDinheiro, setEdAceitaDinheiro] = useState(true)
  const [edAceitaBoletos, setEdAceitaBoletos] = useState(false)
  const [edEhDoacao, setEdEhDoacao] = useState(false)
  const [edPreco, setEdPreco] = useState('')
  const [edQuantidade, setEdQuantidade] = useState('')
  const [edUnidade, setEdUnidade] = useState('kg')
  const [edDescricao, setEdDescricao] = useState('')
  const [edLocalidade, setEdLocalidade] = useState('')
  const [edRegiao, setEdRegiao] = useState<PontoMapa[]>([])
  const [edOrigemId, setEdOrigemId] = useState('')
  const [aGuardar, setAGuardar] = useState(false)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }

    const { data } = await supabase
      .from('materiais_circulares')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('criado_em', { ascending: false })

    setMateriais((data as unknown as MaterialCircular[]) || [])

    const { data: todos } = await supabase
      .from('materiais_circulares')
      .select('*')
      .eq('ativo', true)
      .order('criado_em', { ascending: false })
    setTodosMateriais((todos as unknown as MaterialCircular[]) || [])

    setLoading(false)
  }

  useEffect(() => {
    carregar()
  }, [])

  async function alternarAtivo(material: MaterialCircular) {
    const supabase = createClient()
    await supabase
      .from('materiais_circulares')
      .update({ ativo: !material.ativo })
      .eq('id', material.id)
    await carregar()
  }

  async function eliminar(material: MaterialCircular) {
    const confirmar = window.confirm(
      `Tens a certeza que queres eliminar "${material.titulo}"? Esta ação não pode ser desfeita e remove também qualquer pedido/troca associado.`
    )
    if (!confirmar) return

    const supabase = createClient()
    const { error } = await supabase.from('materiais_circulares').delete().eq('id', material.id)

    if (error) {
      setErro('Não foi possível eliminar: ' + error.message)
      return
    }

    await carregar()
  }

  function iniciarEdicao(material: MaterialCircular) {
    setIdEmEdicao(material.id)
    setErro('')
    setEdTitulo(material.titulo)
    setEdCategoria(material.categoria)
    setEdEtapa(material.etapa)
    setEdEhDoacao(material.eh_doacao)
    setEdAceitaDinheiro(material.eh_doacao ? false : material.aceita_dinheiro)
    setEdAceitaBoletos(material.eh_doacao ? false : material.aceita_boletos)
    setEdPreco(material.preco != null ? String(material.preco) : '')
    setEdQuantidade(material.quantidade != null ? String(material.quantidade) : '')
    setEdUnidade(material.unidade || 'kg')
    setEdDescricao(material.descricao || '')
    setEdLocalidade(material.localidade || '')
    setEdRegiao((material.regiao as PontoMapa[]) || [])
    setEdOrigemId(material.origem_id || '')
  }

  async function guardarEdicao(materialId: string) {
    setErro('')

    if (!edLocalidade.trim() && edRegiao.length < 3) {
      setErro('Indica a localidade, ou desenha a região no mapa, antes de guardar.')
      return
    }

    setAGuardar(true)
    const supabase = createClient()

    const { error } = await supabase
      .from('materiais_circulares')
      .update({
        titulo: edTitulo.trim(),
        categoria: edCategoria,
        etapa: edEtapa,
        tipo_oferta: edEhDoacao ? 'doacao' : 'venda',
        preco: edEhDoacao ? null : edPreco ? parseFloat(edPreco) : null,
        aceita_dinheiro: edEhDoacao ? false : edAceitaDinheiro,
        aceita_boletos: edEhDoacao ? false : edAceitaBoletos,
        eh_doacao: edEhDoacao,
        quantidade: edQuantidade ? parseFloat(edQuantidade) : null,
        unidade: edUnidade,
        descricao: edDescricao.trim() || null,
        localidade: edLocalidade.trim() || null,
        regiao: edRegiao.length >= 3 ? edRegiao : null,
        origem_id: edOrigemId || null,
      })
      .eq('id', materialId)

    setAGuardar(false)

    if (error) {
      setErro('Não foi possível guardar: ' + error.message)
      return
    }

    setIdEmEdicao(null)
    await carregar()
  }

  if (loading) return <p>A carregar...</p>

  return (
    <section className="dashboard">
      <div className="forum-header">
        <h1>As minhas publicações</h1>
        <a href="/cadeia-circular" className="btn btn-secondary">Voltar ao Roteiro de Materiais</a>
      </div>

      {erro && !idEmEdicao && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {materiais.length === 0 && <p className="empty-state">Ainda não publicaste nada no Roteiro de Materiais.</p>}

      <ul className="dashboard-produtos-lista">
        {materiais.map((material) => {
          const aEditar = idEmEdicao === material.id

          return (
            <li key={material.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem' }}>
              {aEditar ? (
                <div className="form" style={{ width: '100%' }}>
                  <label>
                    Título
                    <input value={edTitulo} onChange={(e) => setEdTitulo(e.target.value)} required />
                  </label>

                  <div className="form-row">
                    <label>
                      Etapa da cadeia
                      <select value={edEtapa} onChange={(e) => setEdEtapa(e.target.value)}>
                        {ETAPAS.map((e) => (
                          <option key={e.valor} value={e.valor}>{e.nome}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Categoria
                      <select value={edCategoria} onChange={(e) => setEdCategoria(e.target.value)}>
                        {CATEGORIAS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label>
                    Formas de pagamento aceites
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={!edEhDoacao && edAceitaDinheiro}
                          disabled={edEhDoacao}
                          onChange={(e) => setEdAceitaDinheiro(e.target.checked)}
                        />
                        Dinheiro (€)
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={!edEhDoacao && edAceitaBoletos}
                          disabled={edEhDoacao}
                          onChange={(e) => setEdAceitaBoletos(e.target.checked)}
                        />
                        Boletos (1€ = 1B)
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={edEhDoacao}
                          onChange={(e) => {
                            setEdEhDoacao(e.target.checked)
                            if (e.target.checked) {
                              setEdAceitaDinheiro(false)
                              setEdAceitaBoletos(false)
                            } else {
                              setEdAceitaDinheiro(true)
                            }
                          }}
                        />
                        É uma doação (grátis)
                      </label>
                    </div>
                  </label>

                  {!edEhDoacao && (
                    <label>
                      Preço (€ — igual em boletos, se aceites)
                      <input type="number" step="0.01" min="0" value={edPreco} onChange={(e) => setEdPreco(e.target.value)} />
                    </label>
                  )}

                  <div className="form-row">
                    <label>
                      Quantidade
                      <input type="number" step="0.01" min="0" value={edQuantidade} onChange={(e) => setEdQuantidade(e.target.value)} />
                    </label>
                    <label>
                      Unidade
                      <select value={edUnidade} onChange={(e) => setEdUnidade(e.target.value)}>
                        <option value="kg">kg</option>
                        <option value="unidade">unidade</option>
                        <option value="litro">litro</option>
                        <option value="m3">m³</option>
                        <option value="caixa">caixa</option>
                      </select>
                    </label>
                  </div>

                  <label>
                    Este material vem de... (opcional)
                    <select value={edOrigemId} onChange={(e) => setEdOrigemId(e.target.value)}>
                      <option value="">Não continua nenhuma publicação existente</option>
                      {ETAPAS.filter((e) => ETAPAS.findIndex((x) => x.valor === e.valor) < ETAPAS.findIndex((x) => x.valor === edEtapa) || (edEtapa === 'transformacao' && e.valor === 'transformacao')).map((etapaPrecedente) => {
                        const opcoes = todosMateriais.filter((m) => m.etapa === etapaPrecedente.valor && m.id !== material.id)
                        if (opcoes.length === 0) return null
                        return (
                          <optgroup key={etapaPrecedente.valor} label={etapaPrecedente.nome}>
                            {opcoes.map((m) => (
                              <option key={m.id} value={m.id}>{m.titulo}{m.localidade ? ` (${m.localidade})` : ''}</option>
                            ))}
                          </optgroup>
                        )
                      })}
                    </select>
                    <small style={{ color: 'var(--texto-suave)' }}>
                      Escolhe se este material é a continuação de outra publicação de uma etapa anterior — isso
                      permite mostrar a rota completa no mapa.
                    </small>
                  </label>

                  <label>
                    Localização (obrigatório)
                    <DesenharRegiaoMapa
                      valorInicial={edRegiao}
                      onChange={setEdRegiao}
                      localidade={edLocalidade}
                      onLocalidadeChange={setEdLocalidade}
                    />
                  </label>

                  <label>
                    Descrição
                    <textarea rows={3} value={edDescricao} onChange={(e) => setEdDescricao(e.target.value)} />
                  </label>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-primary" onClick={() => guardarEdicao(material.id)} disabled={aGuardar}>
                      {aGuardar ? 'A guardar...' : 'Guardar alterações'}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setIdEmEdicao(null)}>Cancelar</button>
                  </div>
                  {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <div>
                      <a href={`/cadeia-circular/${material.id}`}>
                        <strong>{material.titulo}</strong>
                      </a>
                      <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                        {NOMES_ETAPA[material.etapa] || material.etapa} · {material.categoria} ·{' '}
                        {new Date(material.criado_em).toLocaleDateString('pt-PT')}
                      </p>
                    </div>
                    <span className="forum-categoria-badge" style={{ background: material.ativo ? undefined : '#999' }}>
                      {material.ativo ? 'Ativa' : 'Desativada'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary" onClick={() => iniciarEdicao(material)}>Editar</button>
                    <button className="btn btn-secondary" onClick={() => alternarAtivo(material)}>
                      {material.ativo ? 'Desativar publicação' : 'Reativar publicação'}
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ color: '#b5652a', borderColor: '#b5652a' }}
                      onClick={() => eliminar(material)}
                    >
                      Eliminar publicação
                    </button>
                  </div>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
