'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import GestorFotosPublicacao from '@/components/GestorFotosPublicacao'
import { enviarFotosPublicacao } from '@/lib/fotoPublicacao'
import type { MaterialCircular, PontoMapa } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

const NOMES_ETAPA: Record<string, string> = {
  materia_prima: 'Matéria-prima',
  transformacao: 'Transformação',
  reutilizacao: 'Resíduos',
}

const ETAPAS = Object.entries(NOMES_ETAPA).map(([valor, nome]) => ({ valor, nome }))

const CATEGORIAS = [
  'Madeira', 'Têxtil', 'Plástico', 'Metal', 'Vidro', 'Orgânico', 'Papel/Cartão', 'Eletrónica', 'Sementes', 'Outro',
]

export default function MinhasPublicacoesCadeiaCircularPage() {
  const { t } = useLocale()
  const [materiais, setMateriais] = useState<MaterialCircular[]>([])
  const [todosMateriais, setTodosMateriais] = useState<MaterialCircular[]>([])
  const [userId, setUserId] = useState<string | null>(null)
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
  const [edVariedade, setEdVariedade] = useState('')
  const [edEpocaPlantio, setEdEpocaPlantio] = useState('')
  const [edLocalidade, setEdLocalidade] = useState('')
  const [edRegiao, setEdRegiao] = useState<PontoMapa[]>([])
  const [edOrigemId, setEdOrigemId] = useState('')
  const [edFotosExistentes, setEdFotosExistentes] = useState<string[]>([])
  const [edFotosNovas, setEdFotosNovas] = useState<File[]>([])
  const [aGuardar, setAGuardar] = useState(false)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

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
    setEdVariedade(material.variedade || '')
    setEdEpocaPlantio(material.epoca_plantio || '')
    setEdLocalidade(material.localidade || '')
    setEdRegiao((material.regiao as PontoMapa[]) || [])
    setEdOrigemId(material.origem_id || '')
    setEdFotosExistentes(material.fotos_urls?.length ? material.fotos_urls : (material.foto_url ? [material.foto_url] : []))
    setEdFotosNovas([])
  }

  // "É uma doação" e as restantes formas de pagamento anulam-se
  // mutuamente: marcar uma desmarca sempre a outra.
  function alternarEdDinheiro(marcado: boolean) {
    setEdAceitaDinheiro(marcado)
    if (marcado) setEdEhDoacao(false)
  }

  function alternarEdBoletos(marcado: boolean) {
    setEdAceitaBoletos(marcado)
    if (marcado) setEdEhDoacao(false)
  }

  function alternarEdDoacao(marcado: boolean) {
    setEdEhDoacao(marcado)
    if (marcado) {
      setEdAceitaDinheiro(false)
      setEdAceitaBoletos(false)
    }
  }

  async function guardarEdicao(materialId: string) {
    setErro('')

    if (!edLocalidade.trim() && edRegiao.length < 3) {
      setErro('Indica a localidade, ou desenha a região no mapa, antes de guardar.')
      return
    }

    setAGuardar(true)
    const supabase = createClient()

    let fotosFinais = edFotosExistentes
    if (edFotosNovas.length > 0 && userId) {
      const resultado = await enviarFotosPublicacao(edFotosNovas, userId)
      if ('erro' in resultado) {
        setErro(resultado.erro)
        setAGuardar(false)
        return
      }
      fotosFinais = [...edFotosExistentes, ...resultado.urls]
    }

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
        variedade: edCategoria === 'Sementes' ? edVariedade.trim() || null : null,
        epoca_plantio: edCategoria === 'Sementes' ? edEpocaPlantio.trim() || null : null,
        foto_url: fotosFinais[0] || null,
        fotos_urls: fotosFinais,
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
        <h1>{t('rmp.titulo')}</h1>
        <a href="/cadeia-circular" className="btn btn-secondary">{t('rmp.voltar')}</a>
      </div>

      {erro && !idEmEdicao && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {materiais.length === 0 && <p className="empty-state">{t('rmp.aindaNao')}</p>}

      <ul className="dashboard-produtos-lista">
        {materiais.map((material) => {
          const aEditar = idEmEdicao === material.id

          return (
            <li key={material.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem' }}>
              {aEditar ? (
                <div className="form" style={{ width: '100%' }}>
                  <label>
                    {t('rmp.tituloItem')}
                    <input value={edTitulo} onChange={(e) => setEdTitulo(e.target.value)} required />
                  </label>

                  <div className="form-row">
                    <label>
                      {t('rmp.etapaCadeia')}
                      <select value={edEtapa} onChange={(e) => setEdEtapa(e.target.value)}>
                        {ETAPAS.map((e) => (
                          <option key={e.valor} value={e.valor}>{e.nome}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t('rmp.categoria')}
                      <select value={edCategoria} onChange={(e) => setEdCategoria(e.target.value)}>
                        {CATEGORIAS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {edCategoria === 'Sementes' && (
                    <div className="form-row">
                      <label>
                        {t('roteiro.variedade')}
                        <input value={edVariedade} onChange={(e) => setEdVariedade(e.target.value)} placeholder="Ex: milho-crioulo" />
                      </label>
                      <label>
                        {t('roteiro.epocaPlantio')}
                        <input value={edEpocaPlantio} onChange={(e) => setEdEpocaPlantio(e.target.value)} placeholder="Ex: Outono" />
                      </label>
                    </div>
                  )}

                  <label>
                    {t('rmp.formasPagamento')}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal', flexBasis: '100%' }}>
                        <input
                          type="checkbox"
                          checked={edEhDoacao}
                          onChange={(e) => alternarEdDoacao(e.target.checked)}
                        />
                        {t('rmp.ehDoacao')}
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={edAceitaBoletos}
                          onChange={(e) => alternarEdBoletos(e.target.checked)}
                        />
                        {t('rmp.boletosTaxa')}
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={edAceitaDinheiro}
                          onChange={(e) => alternarEdDinheiro(e.target.checked)}
                        />
                        {t('rmp.dinheiro')}
                      </label>
                    </div>
                  </label>

                  {!edEhDoacao && (
                    <label>
                      {t('rmp.preco')}
                      <input type="number" step="0.01" min="0" value={edPreco} onChange={(e) => setEdPreco(e.target.value)} />
                    </label>
                  )}

                  <div className="form-row">
                    <label>
                      {t('rmp.quantidade')}
                      <input type="number" step="0.01" min="0" value={edQuantidade} onChange={(e) => setEdQuantidade(e.target.value)} />
                    </label>
                    <label>
                      {t('rmp.unidade')}
                      <select value={edUnidade} onChange={(e) => setEdUnidade(e.target.value)}>
                        <option value="kg">{t('rmp.unidadeKg')}</option>
                        <option value="unidade">{t('rmp.unidadeUnidade')}</option>
                        <option value="litro">{t('rmp.unidadeLitro')}</option>
                        <option value="m3">{t('rmp.unidadeM3')}</option>
                        <option value="caixa">{t('rmp.unidadeCaixa')}</option>
                      </select>
                    </label>
                  </div>

                  <label>
                    {t('rmp.vemDe')}
                    <select value={edOrigemId} onChange={(e) => setEdOrigemId(e.target.value)}>
                      <option value="">{t('rmp.naoContinua')}</option>
                      {ETAPAS.filter((e) => ETAPAS.findIndex((x) => x.valor === e.valor) < ETAPAS.findIndex((x) => x.valor === edEtapa) || (edEtapa === 'transformacao' && e.valor === 'transformacao')).map((etapaPrecedente) => {
                        const opcoes = todosMateriais
                          .filter((m) => m.etapa === etapaPrecedente.valor && m.id !== material.id)
                          .sort((a, b) => a.titulo.localeCompare(b.titulo))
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
                      {t('rmp.escolheOrigem')}
                    </small>
                  </label>

                  <label>
                    {t('rmp.localizacaoObrigatoria')}
                    <DesenharRegiaoMapa
                      valorInicial={edRegiao}
                      onChange={setEdRegiao}
                      localidade={edLocalidade}
                      onLocalidadeChange={setEdLocalidade}
                    />
                  </label>

                  <label>
                    {t('rmp.descricao')}
                    <textarea rows={3} value={edDescricao} onChange={(e) => setEdDescricao(e.target.value)} />
                  </label>

                  <label>
                    {t('roteiro.fotoOpcional')}
                    <GestorFotosPublicacao
                      fotosExistentes={edFotosExistentes}
                      onRemoverExistente={(url) => setEdFotosExistentes((fs) => fs.filter((f) => f !== url))}
                      ficheirosNovos={edFotosNovas}
                      onChangeFicheirosNovos={setEdFotosNovas}
                    />
                  </label>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-primary" onClick={() => guardarEdicao(material.id)} disabled={aGuardar}>
                      {aGuardar ? t('rmp.aGuardar') : t('rmp.guardarAlteracoes')}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setIdEmEdicao(null)}>{t('rmp.cancelar')}</button>
                  </div>
                  {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                      {material.foto_url && (
                        <img
                          src={material.foto_url}
                          alt=""
                          style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 'var(--radius-sm)', flexShrink: 0 }}
                        />
                      )}
                      <div>
                        <a href={`/cadeia-circular/${material.id}`}>
                          <strong>{material.titulo}</strong>
                        </a>
                        <p style={{ margin: '0.2rem 0', color: 'var(--texto-suave)', fontSize: '0.85rem' }}>
                          {NOMES_ETAPA[material.etapa] || material.etapa} · {material.categoria} ·{' '}
                          {new Date(material.criado_em).toLocaleDateString('pt-PT')}
                        </p>
                      </div>
                    </div>
                    <span className="forum-categoria-badge" style={{ background: material.ativo ? undefined : '#999' }}>
                      {material.ativo ? 'Ativa' : 'Desativada'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary" onClick={() => iniciarEdicao(material)}>{t('rmp.editar')}</button>
                    <button className="btn btn-secondary" onClick={() => alternarAtivo(material)}>
                      {material.ativo ? 'Desativar publicação' : 'Reativar publicação'}
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ color: '#c1633b', borderColor: '#c1633b' }}
                      onClick={() => eliminar(material)}
                    >
                      {t('rmp.eliminarPublicacao')}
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
