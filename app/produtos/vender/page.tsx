'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { enviarFotosPublicacao } from '@/lib/fotoPublicacao'
import { enviarNotificacaoNovidade } from '@/lib/notificacoes'
import GestorFotosPublicacao from '@/components/GestorFotosPublicacao'
import NovaCategoriaGenerica from '@/components/NovaCategoriaGenerica'
import { useLocale } from '@/lib/i18n'
import type { Categoria, Produto } from '@/lib/supabase'

export default function VenderSegundaMaoPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [meusArtigos, setMeusArtigos] = useState<Produto[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])

  const [titulo, setTitulo] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [preco, setPreco] = useState('')
  const [aceitaDinheiro, setAceitaDinheiro] = useState(true)
  const [aceitaBoletos, setAceitaBoletos] = useState(false)
  const [ehDoacao, setEhDoacao] = useState(false)
  const [infoEntrega, setInfoEntrega] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  const [aPublicar, setAPublicar] = useState(false)
  const [erro, setErro] = useState('')

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

    const { data: listaArtigos } = await supabase
      .from('produtos')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('criado_em', { ascending: false })
    setMeusArtigos((listaArtigos as Produto[]) || [])

    const { data: listaCategorias } = await supabase.from('categorias').select('*').order('nome')
    setCategorias((listaCategorias as Categoria[]) || [])

    setLoading(false)
  }

  useEffect(() => {
    carregar()
  }, [])

  async function publicar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAPublicar(true)
    setErro('')
    const supabase = createClient()

    let fotosUrls: string[] = []
    if (fotos.length > 0) {
      const resultado = await enviarFotosPublicacao(fotos, userId)
      if ('erro' in resultado) {
        setErro(resultado.erro)
        setAPublicar(false)
        return
      }
      fotosUrls = resultado.urls
    }

    const { data: novoArtigo, error } = await supabase
      .from('produtos')
      .insert({
        user_id: userId,
        segunda_mao: true,
        titulo,
        categoria_id: categoriaId || null,
        descricao,
        preco: ehDoacao ? null : preco ? parseFloat(preco) : null,
        meio_troca: ehDoacao ? 'oferta' : aceitaBoletos && !aceitaDinheiro ? 'boletos' : 'dinheiro',
        preco_boletos: ehDoacao ? null : aceitaBoletos && preco ? parseFloat(preco) : null,
        aceita_dinheiro: ehDoacao ? false : aceitaDinheiro,
        aceita_boletos: ehDoacao ? false : aceitaBoletos,
        eh_doacao: ehDoacao,
        unidade: 'unidade',
        quantidade_disponivel: 1,
        info_entrega: infoEntrega || null,
        visivel_consumidor: true,
        visivel_negocio: true,
        fotos: fotosUrls,
      })
      .select()
      .single()

    if (error || !novoArtigo) {
      setErro('Não foi possível publicar: ' + (error?.message || ''))
      setAPublicar(false)
      return
    }

    if (categoriaId) {
      await supabase.from('produto_categorias').insert({ produto_id: novoArtigo.id, categoria_id: categoriaId })
    }

    await enviarNotificacaoNovidade({
      categoria: 'novos_produtos',
      excluirUserId: userId,
      tipo: 'novo_produto_mercado',
      titulo: t('segmao.notifTitulo'),
      mensagem: `"${novoArtigo.titulo}" ${t('segmao.notifMensagem')}`,
      link: `/produtos/${novoArtigo.id}`,
    })

    setTitulo('')
    setCategoriaId('')
    setDescricao('')
    setPreco('')
    setAceitaDinheiro(true)
    setAceitaBoletos(false)
    setEhDoacao(false)
    setInfoEntrega('')
    setFotos([])
    setAPublicar(false)
    await carregar()
  }

  async function alternarAtivo(artigo: Produto) {
    const supabase = createClient()
    await supabase.from('produtos').update({ ativo: !artigo.ativo }).eq('id', artigo.id)
    setMeusArtigos((prev) => prev.map((a) => (a.id === artigo.id ? { ...a, ativo: !a.ativo } : a)))
  }

  async function eliminarArtigo(id: string) {
    const confirmar = window.confirm(t('segmao.confirmarEliminar'))
    if (!confirmar) return
    const supabase = createClient()
    await supabase.from('produtos').delete().eq('id', id)
    setMeusArtigos((prev) => prev.filter((a) => a.id !== id))
  }

  if (loading) return <p>{t('segmao.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('segmao.titulo')}</h1>
      <p>{t('segmao.subtitulo')}</p>

      <form onSubmit={publicar} className="form">
        <label>
          {t('segmao.tituloItem')}
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required placeholder={t('segmao.placeholderTitulo')} />
        </label>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
          <label style={{ flex: '1 1 200px' }}>
            {t('segmao.categoria')}
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">{t('segmao.semCategoria')}</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </select>
          </label>
          <NovaCategoriaGenerica
            tabela="categorias"
            colunaValor="slug"
            pequeno
            onCriada={async () => {
              const supabase = createClient()
              const { data } = await supabase.from('categorias').select('*').order('nome')
              setCategorias((data as Categoria[]) || [])
            }}
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexDirection: 'row' }}>
          <input type="checkbox" checked={ehDoacao} onChange={(e) => setEhDoacao(e.target.checked)} style={{ width: 'auto' }} />
          {t('segmao.ehOferta')}
        </label>
        {!ehDoacao && (
          <>
            <label>
              {t('segmao.preco')}
              <input type="number" step="0.01" min="0" value={preco} onChange={(e) => setPreco(e.target.value)} />
            </label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexDirection: 'row', fontWeight: 'normal' }}>
                <input type="checkbox" checked={aceitaDinheiro} onChange={(e) => setAceitaDinheiro(e.target.checked)} style={{ width: 'auto' }} />
                {t('segmao.dinheiro')}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexDirection: 'row', fontWeight: 'normal' }}>
                <input type="checkbox" checked={aceitaBoletos} onChange={(e) => setAceitaBoletos(e.target.checked)} style={{ width: 'auto' }} />
                {t('segmao.boletos')}
              </label>
            </div>
          </>
        )}
        <label>
          {t('segmao.descricao')}
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder={t('segmao.placeholderDescricao')} />
        </label>
        <label>
          {t('segmao.entregaRecolha')}
          <input value={infoEntrega} onChange={(e) => setInfoEntrega(e.target.value)} placeholder={t('segmao.placeholderEntrega')} />
        </label>
        <label>
          {t('segmao.fotos')}
          <GestorFotosPublicacao
            fotosExistentes={[]}
            onRemoverExistente={() => {}}
            ficheirosNovos={fotos}
            onChangeFicheirosNovos={setFotos}
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={aPublicar}>
          {aPublicar ? t('segmao.aPublicar') : t('segmao.publicar')}
        </button>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>

      <h2 style={{ marginTop: '2rem' }}>{t('segmao.meusArtigos')}</h2>
      {meusArtigos.length === 0 ? (
        <p className="empty-state">{t('segmao.semArtigos')}</p>
      ) : (
        <ul className="dashboard-produtos-lista">
          {meusArtigos.map((artigo) => (
            <li key={artigo.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <a href={`/produtos/${artigo.id}`}>
                {artigo.titulo}{!artigo.ativo && ` (${t('segmao.inativo')})`}
              </a>
              <div className="botoes-acao-grupo">
                <button type="button" className="btn btn-secondary" onClick={() => alternarAtivo(artigo)}>
                  {artigo.ativo ? t('segmao.marcarVendido') : t('segmao.reativar')}
                </button>
                <button type="button" className="btn btn-secondary" style={{ color: '#c1633b', borderColor: '#c1633b' }} onClick={() => eliminarArtigo(artigo.id)}>
                  {t('segmao.eliminar')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
