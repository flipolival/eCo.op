'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Produto, Categoria, PontoMapa } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import NovaCategoriaGenerica from '@/components/NovaCategoriaGenerica'
import { IconeInfo } from '@/components/Icones'

export default function DashboardProdutorPage() {
  const { t } = useLocale()
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [notificarProcura, setNotificarProcura] = useState(false)
  const [aGuardarNotificacao, setAGuardarNotificacao] = useState(false)
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [regiaoInicial, setRegiaoInicial] = useState<PontoMapa[] | null>(null)
  const [aGuardarRegiao, setAGuardarRegiao] = useState(false)
  const [regiaoGuardada, setRegiaoGuardada] = useState(false)
  const [encomendasPendentes, setEncomendasPendentes] = useState<any[]>([])

  const [edApenasCooperativa, setEdApenasCooperativa] = useState(false)
  const [minhaCooperativa, setMinhaCooperativa] = useState<string | null>(null)
  const [categorias, setCategorias] = useState<Categoria[]>([])

  // Edição de um produto já existente
  const [idEmEdicao, setIdEmEdicao] = useState<string | null>(null)
  const [edTitulo, setEdTitulo] = useState('')
  const [edPreco, setEdPreco] = useState('')
  const [edAceitaDinheiro, setEdAceitaDinheiro] = useState(true)
  const [edAceitaBoletos, setEdAceitaBoletos] = useState(false)
  const [edEhDoacao, setEdEhDoacao] = useState(false)
  const [edUnidade, setEdUnidade] = useState('kg')
  const [edQuantidade, setEdQuantidade] = useState('')
  const [edInfoEntrega, setEdInfoEntrega] = useState('')
  const [edEncomendaMin, setEdEncomendaMin] = useState('')
  const [edEncomendaMax, setEdEncomendaMax] = useState('')
  const [edVisivelConsumidor, setEdVisivelConsumidor] = useState(true)
  const [edVisivelNegocio, setEdVisivelNegocio] = useState(true)
  const [edFrequenciaEncomenda, setEdFrequenciaEncomenda] = useState('')
  const [edDescricao, setEdDescricao] = useState('')
  const [edCategoriasSelecionadas, setEdCategoriasSelecionadas] = useState<string[]>([])
  const [edFotosExistentes, setEdFotosExistentes] = useState<string[]>([])
  const [edFotosNovas, setEdFotosNovas] = useState<File[]>([])
  const [aGuardarEdicao, setAGuardarEdicao] = useState(false)
  const [erroEdicao, setErroEdicao] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/produtor/login'
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_nome, cooperativa_confirmada')
        .eq('user_id', userData.user.id)
        .maybeSingle()
      if (perfil?.cooperativa_nome && perfil?.cooperativa_confirmada) {
        setMinhaCooperativa(perfil.cooperativa_nome)
      }

      const { data: produtor } = await supabase
        .from('produtores')
        .select('id, notificar_procura_sem_resultado, regiao')
        .eq('user_id', userData.user.id)
        .single()

      if (produtor) {
        setProdutorId(produtor.id)
        setNotificarProcura(!!produtor.notificar_procura_sem_resultado)
        setRegiaoInicial((produtor.regiao as PontoMapa[]) || null)
        const { data: listaProdutos } = await supabase
          .from('produtos')
          .select('*, produto_categorias(categoria_id)')
          .eq('produtor_id', produtor.id)
          .order('criado_em', { ascending: false })
        setProdutos((listaProdutos as Produto[]) || [])

        const { data: listaEncomendas } = await supabase
          .from('encomendas')
          .select('*, produtos(titulo)')
          .eq('produtor_id', produtor.id)
          .eq('estado', 'pendente')
          .order('criado_em', { ascending: false })

        const listaComPerfis = listaEncomendas || []
        const idsCompradores = [...new Set(listaComPerfis.map((e: any) => e.comprador_id))]
        if (idsCompradores.length > 0) {
          const { data: perfisCompradores } = await supabase
            .from('perfis')
            .select('user_id, nome_exibicao')
            .in('user_id', idsCompradores)
          const mapaPerfis = new Map((perfisCompradores || []).map((p: any) => [p.user_id, p]))
          for (const enc of listaComPerfis) {
            enc.perfilComprador = mapaPerfis.get(enc.comprador_id)
          }
        }
        setEncomendasPendentes(listaComPerfis)
      }

      const { data: listaCategorias } = await supabase
        .from('categorias')
        .select('*')
        .order('nome')
      const categoriasOrdenadas = [...((listaCategorias as Categoria[]) || [])].sort((a, b) => {
        const aEhOutros = a.nome.toLowerCase().startsWith('outro')
        const bEhOutros = b.nome.toLowerCase().startsWith('outro')
        if (aEhOutros && !bEhOutros) return 1
        if (!aEhOutros && bEhOutros) return -1
        return 0
      })
      setCategorias(categoriasOrdenadas)

      setLoading(false)
    }
    carregar()
  }, [])

  async function removerProduto(id: string) {
    const supabase = createClient()
    await supabase.from('produtos').delete().eq('id', id)
    setProdutos(produtos.filter((p) => p.id !== id))
  }

  function iniciarEdicao(produto: any) {
    setIdEmEdicao(produto.id)
    setEdTitulo(produto.titulo)
    setEdPreco(produto.preco != null ? String(produto.preco) : '')
    setEdAceitaDinheiro(produto.eh_doacao ? false : produto.aceita_dinheiro ?? (produto.meio_troca === 'dinheiro'))
    setEdAceitaBoletos(produto.eh_doacao ? false : produto.aceita_boletos ?? (produto.meio_troca === 'boletos'))
    setEdEhDoacao(produto.eh_doacao ?? (produto.meio_troca === 'oferta'))
    setEdUnidade(produto.unidade || 'kg')
    setEdQuantidade(produto.quantidade_disponivel != null ? String(produto.quantidade_disponivel) : '')
    setEdInfoEntrega(produto.info_entrega || '')
    setEdEncomendaMin(produto.encomenda_min_kg != null ? String(produto.encomenda_min_kg) : '')
    setEdEncomendaMax(produto.encomenda_max_kg != null ? String(produto.encomenda_max_kg) : '')
    setEdVisivelConsumidor(produto.visivel_consumidor !== false)
    setEdVisivelNegocio(produto.visivel_negocio !== false)
    setEdFrequenciaEncomenda(produto.frequencia_encomenda || '')
    setEdDescricao(produto.descricao || '')
    setEdFotosExistentes(produto.fotos || [])
    setEdFotosNovas([])
    setErroEdicao('')
    // produto_categorias vem da query inicial como [{categoria_id: '...'}, ...]
    const categoriasAtuais = (produto.produto_categorias || []).map((pc: any) => pc.categoria_id)
    setEdCategoriasSelecionadas(categoriasAtuais)
  }

  function cancelarEdicao() {
    setIdEmEdicao(null)
    setErroEdicao('')
  }

  function alternarCategoriaEdicao(categoriaId: string) {
    setEdCategoriasSelecionadas((atuais) =>
      atuais.includes(categoriaId)
        ? atuais.filter((id) => id !== categoriaId)
        : [...atuais, categoriaId]
    )
  }

  function removerFotoExistente(url: string) {
    setEdFotosExistentes((atuais) => atuais.filter((f) => f !== url))
  }

  async function guardarEdicao(e: React.FormEvent, id: string) {
    e.preventDefault()
    if (!produtorId) return

    if (!edVisivelConsumidor && !edVisivelNegocio) {
      setErroEdicao('Escolhe pelo menos um grupo para quem o produto deve aparecer.')
      return
    }

    setAGuardarEdicao(true)
    setErroEdicao('')
    const supabase = createClient()

    // 1. Fazer upload das fotos novas escolhidas
    const urlsNovas: string[] = []
    for (const ficheiro of edFotosNovas) {
      const extensao = ficheiro.name.split('.').pop()
      const nomeFicheiro = `${produtorId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extensao}`

      const { error: erroUploadFoto } = await supabase.storage
        .from('produtos-fotos')
        .upload(nomeFicheiro, ficheiro)

      if (erroUploadFoto) {
        setErroEdicao('Erro ao enviar uma das fotos: ' + erroUploadFoto.message)
        setAGuardarEdicao(false)
        return
      }

      const { data: urlPublica } = supabase.storage
        .from('produtos-fotos')
        .getPublicUrl(nomeFicheiro)

      urlsNovas.push(urlPublica.publicUrl)
    }

    const fotosFinais = [...edFotosExistentes, ...urlsNovas]

    // 2. Atualizar os dados do produto
    const { data, error } = await supabase
      .from('produtos')
      .update({
        titulo: edTitulo,
        preco: edEhDoacao ? null : edPreco ? parseFloat(edPreco) : null,
        meio_troca: edEhDoacao ? 'oferta' : edAceitaBoletos && !edAceitaDinheiro ? 'boletos' : 'dinheiro',
        preco_boletos: edEhDoacao ? null : edAceitaBoletos && edPreco ? parseFloat(edPreco) : null,
        aceita_dinheiro: edEhDoacao ? false : edAceitaDinheiro,
        aceita_boletos: edEhDoacao ? false : edAceitaBoletos,
        eh_doacao: edEhDoacao,
        unidade: edUnidade,
        quantidade_disponivel: edQuantidade ? parseFloat(edQuantidade) : null,
        info_entrega: edInfoEntrega,
        encomenda_min_kg: edEncomendaMin ? parseFloat(edEncomendaMin) : null,
        encomenda_max_kg: edEncomendaMax ? parseFloat(edEncomendaMax) : null,
        encomenda_unidade: edUnidade,
        visivel_consumidor: edVisivelConsumidor,
        visivel_negocio: edVisivelNegocio,
        frequencia_encomenda: edFrequenciaEncomenda || null,
        descricao: edDescricao,
        fotos: fotosFinais,
        categoria_id: edCategoriasSelecionadas[0] || null,
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      setErroEdicao('Erro ao guardar as alterações: ' + error.message)
      setAGuardarEdicao(false)
      return
    }

    // 3. Substituir as categorias associadas: apaga as antigas e insere as novas
    await supabase.from('produto_categorias').delete().eq('produto_id', id)
    if (edCategoriasSelecionadas.length > 0) {
      const linhas = edCategoriasSelecionadas.map((categoriaId) => ({
        produto_id: id,
        categoria_id: categoriaId,
      }))
      const { error: erroCategorias } = await supabase.from('produto_categorias').insert(linhas)
      if (erroCategorias) {
        setErroEdicao('Produto atualizado, mas houve um erro ao guardar as categorias: ' + erroCategorias.message)
      }
    }

    // 4. Atualizar a lista local, mantendo a relação produto_categorias em memória
    setProdutos(
      produtos.map((p) =>
        p.id === id
          ? ({
              ...(data as Produto),
              produto_categorias: edCategoriasSelecionadas.map((categoriaId) => ({ categoria_id: categoriaId })),
            } as any)
          : p
      )
    )
    setAGuardarEdicao(false)
    setIdEmEdicao(null)
  }

  if (loading) return <p>A carregar...</p>

  async function handleAlternarNotificarProcura(valor: boolean) {
    if (!produtorId) return
    setAGuardarNotificacao(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('produtores')
      .update({ notificar_procura_sem_resultado: valor })
      .eq('id', produtorId)

    if (!error) {
      setNotificarProcura(valor)
    }
    setAGuardarNotificacao(false)
  }

  async function handleGuardarRegiao(e: React.FormEvent) {
    e.preventDefault()
    if (!produtorId) return
    setAGuardarRegiao(true)
    setRegiaoGuardada(false)
    const supabase = createClient()
    const { error } = await supabase
      .from('produtores')
      .update({ regiao: regiao.length >= 3 ? regiao : null })
      .eq('id', produtorId)

    if (!error) {
      setRegiaoGuardada(true)
    }
    setAGuardarRegiao(false)
  }

  return (
    <section className="dashboard">
      <h1>{t('prod.painel')}</h1>

      <div className="dashboard-novo-produto">
        <h2>{t('prod.encomendasPorTratar')}</h2>
        {encomendasPendentes.length === 0 && <p className="empty-state">{t('prod.semEncomendasPendentes')}</p>}
        {encomendasPendentes.length > 0 && (
          <ul className="forum-lista-respostas">
            {encomendasPendentes.map((enc) => (
              <li key={enc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span>
                  <strong>{enc.produtos?.titulo || t('prod.disponiveis')}</strong>
                  {' · '}
                  {t('prod.de')} {enc.perfilComprador?.nome_exibicao || t('prod.utilizador')}
                </span>
              </li>
            ))}
          </ul>
        )}
        <a href="/produtor/encomendas" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
          {t('prod.verTodasEncomendas')}
        </a>
      </div>



      <div className="dashboard-lista">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>{t('prod.meusProdutos')}</h2>
          <a href="/produtos/novo" className="btn btn-primary">
            + {t('prod.adicionarProduto')}
          </a>
        </div>
        {produtos.length === 0 && <p>{t('prod.aindaNaoTens')}</p>}
        <ul className="dashboard-produtos-lista">
          {produtos.map((produto: any) => (
            <li key={produto.id} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              {idEmEdicao === produto.id ? (
                <form onSubmit={(e) => guardarEdicao(e, produto.id)} className="form">
                  <label>
                    {t('prod.tituloProduto')}
                    <input value={edTitulo} onChange={(e) => setEdTitulo(e.target.value)} required />
                  </label>
                  <div className="form-row">
                    <label>
                      {t('prod.formasPagamento')}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                          <input
                            type="checkbox"
                            checked={!edEhDoacao && edAceitaDinheiro}
                            disabled={edEhDoacao}
                            onChange={(e) => setEdAceitaDinheiro(e.target.checked)}
                          />
                          {t('prod.dinheiro')}
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                          <input
                            type="checkbox"
                            checked={!edEhDoacao && edAceitaBoletos}
                            disabled={edEhDoacao}
                            onChange={(e) => setEdAceitaBoletos(e.target.checked)}
                          />
                          {t('prod.boletosTaxa')}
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
                          {t('prod.ehDoacao')}
                        </label>
                      </div>
                    </label>
                  </div>
                  {!edEhDoacao && (
                    <div className="form-row">
                      <label>
                        {t('prod.preco')}
                        <input type="number" step="0.01" value={edPreco} onChange={(e) => setEdPreco(e.target.value)} />
                      </label>
                    </div>
                  )}
                  <div className="form-row">
                    <label>
                      {t('prod.quantidadeDisponivel')}
                      <input type="number" step="0.01" value={edQuantidade} onChange={(e) => setEdQuantidade(e.target.value)} />
                      <small style={{ color: 'var(--texto-suave)' }}>{t('prod.ajudaQuantidade')}</small>
                    </label>
                    <label>
                      {t('prod.unidade')}
                      <select value={edUnidade} onChange={(e) => setEdUnidade(e.target.value)}>
                        <option value="kg">{t('prod.unidadeKg')}</option>
                        <option value="g">{t('prod.unidadeG')}</option>
                        <option value="unidade">{t('prod.unidadeUnidade')}</option>
                        <option value="litro">{t('prod.unidadeLitro')}</option>
                        <option value="duzia">{t('prod.unidadeDuzia')}</option>
                        <option value="caixa">{t('prod.unidadeCaixa')}</option>
                        <option value="hora">{t('prod.unidadeHora')}</option>
                      </select>
                    </label>
                  </div>
                  <div className="form-row">
                    <label>
                      {t('prod.volumeMin')}
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Ex: 1"
                        value={edEncomendaMin}
                        onChange={(e) => setEdEncomendaMin(e.target.value)}
                      />
                    </label>
                    <label>
                      {t('prod.volumeMax')}
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Ex: 20"
                        value={edEncomendaMax}
                        onChange={(e) => setEdEncomendaMax(e.target.value)}
                      />
                    </label>
                  </div>
                  <label>
                    {t('prod.visivelPara')}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={edVisivelConsumidor}
                          onChange={(e) => setEdVisivelConsumidor(e.target.checked)}
                        />
                        {t('prod.consumidores')}
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                        <input
                          type="checkbox"
                          checked={edVisivelNegocio}
                          onChange={(e) => setEdVisivelNegocio(e.target.checked)}
                        />
                        {t('prod.negocios')}
                      </label>
                    </div>
                  </label>
                  <label>
                    {t('prod.frequenciaEsperada')}
                    <select value={edFrequenciaEncomenda} onChange={(e) => setEdFrequenciaEncomenda(e.target.value)}>
                      <option value="">{t('prod.naoEspecificada')}</option>
                      <option value="pontual">{t('prod.pontual')}</option>
                      <option value="semanal">{t('prod.semanal')}</option>
                      <option value="quinzenal">{t('prod.quinzenal')}</option>
                      <option value="mensal">{t('prod.mensal')}</option>
                      <option value="sazonal">{t('prod.sazonal')}</option>
                    </select>
                  </label>
                  <label>
                    {t('prod.descricao')}
                    <textarea value={edDescricao} onChange={(e) => setEdDescricao(e.target.value)} />
                  </label>
                  <label>
                    {t('prod.categorias')}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
                      {categorias.map((cat) => (
                        <label key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                          <input
                            type="checkbox"
                            checked={edCategoriasSelecionadas.includes(cat.id)}
                            onChange={() => alternarCategoriaEdicao(cat.id)}
                          />
                          {cat.nome}
                        </label>
                      ))}
                    </div>
                  </label>
                  <NovaCategoriaGenerica
                    tabela="categorias"
                    colunaValor="slug"
                    pequeno
                    onCriada={async (categoria) => {
                      const supabase = createClient()
                      const { data: listaCategorias } = await supabase.from('categorias').select('*').order('nome')
                      setCategorias((listaCategorias as Categoria[]) || [])
                      if (categoria.id) {
                        setEdCategoriasSelecionadas((atuais) => [...atuais, categoria.id!])
                      }
                    }}
                  />
                  <label>
                    {t('prod.infoEntrega')}
                    <input
                      value={edInfoEntrega}
                      onChange={(e) => setEdInfoEntrega(e.target.value)}
                    />
                  </label>
                  <label>
                    {t('prod.fotosAtuais')}
                    {edFotosExistentes.length === 0 && <p className="form-mensagem">{t('prod.semFotos')}</p>}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.4rem' }}>
                      {edFotosExistentes.map((url) => (
                        <div key={url} style={{ position: 'relative' }}>
                          <img src={url} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 4 }} />
                          <button
                            type="button"
                            onClick={() => removerFotoExistente(url)}
                            className="btn btn-secondary"
                            style={{ position: 'absolute', top: -8, right: -8, padding: '0 6px', lineHeight: '1.4rem' }}
                            title={t('prod.removerFoto')}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </label>
                  <label>
                    {t('prod.adicionarNovasFotos')}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => setEdFotosNovas(e.target.files ? Array.from(e.target.files) : [])}
                    />
                  </label>
                  {erroEdicao && <p className="form-mensagem form-mensagem--erro">{erroEdicao}</p>}
                  <div className="form-row">
                    <button type="submit" className="btn btn-primary" disabled={aGuardarEdicao}>
                      {aGuardarEdicao ? t('prod.aGuardar') : t('prod.guardarAlteracoes')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={cancelarEdicao} disabled={aGuardarEdicao}>
                      {t('prod.cancelar')}
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {produto.fotos && produto.fotos.length > 0 && (
                      <img
                        src={produto.fotos[0]}
                        alt={produto.titulo}
                        style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4 }}
                      />
                    )}
                    <div>
                      <strong>{produto.titulo}</strong> —{' '}
                      {produto.quantidade_disponivel != null
                        ? `${produto.quantidade_disponivel} ${produto.unidade} ${t('prod.disponiveis')}`
                        : t('prod.semLimite')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary" onClick={() => iniciarEdicao(produto)}>
                      {t('prod.editar')}
                    </button>
                    <button className="btn btn-secondary" onClick={() => removerProduto(produto.id)}>
                      {t('prod.remover')}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="dashboard-novo-produto">
        <h2>{t('prod.notificacoes')}</h2>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
          <input
            type="checkbox"
            checked={notificarProcura}
            disabled={aGuardarNotificacao}
            onChange={(e) => handleAlternarNotificarProcura(e.target.checked)}
          />
          Avisar-me se alguém procurar um produto que não está disponível
        </label>
        <a href="/produtos/pedidos" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
          Ver lista de produtos pedidos pela comunidade →
        </a>
      </div>
      <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
        <IconeInfo /> {t('prod.editarRegiaoFotoAviso')} <a href="/perfil/editar">{t('prod.editarPerfilLink')}</a>.
      </p>
    </section>
  )
}
