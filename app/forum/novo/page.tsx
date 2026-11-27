'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Comunidade, ForumCategoria } from '@/lib/supabase'
import { listarMinhasComunidades } from '@/lib/comunidades'
import { comunidadeDaUrl } from '@/lib/comunidadeFiltro'
import SeletorAnexoForum from '@/components/SeletorAnexoForum'
import NovaCategoriaForum from '@/components/NovaCategoriaForum'
import EditorMensagemForum from '@/components/EditorMensagemForum'
import { enviarAnexoForum } from '@/lib/forumAnexos'
import { useLocale } from '@/lib/i18n'

export default function NovoTopicoPage() {
  const { t } = useLocale()
  const [categorias, setCategorias] = useState<ForumCategoria[]>([])
  const [categoriaId, setCategoriaId] = useState('')
  const [comunidades, setComunidades] = useState<Comunidade[]>([])
  const [comunidadeId, setComunidadeId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [conteudo, setConteudo] = useState('')
  const [ficheiro, setFicheiro] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (userData.user) {
        const minhas = await listarMinhasComunidades(supabase, userData.user.id)
        setComunidades(minhas)
        // Vindo da Economia Comunitária (?comunidade=<id>), já vem escolhida.
        const daUrl = comunidadeDaUrl()
        if (daUrl && minhas.some((c) => c.id === daUrl)) setComunidadeId(daUrl)
      }
      const { data } = await supabase.from('forum_categorias').select('*').order('nome')
      const categorias = (data as ForumCategoria[]) || []
      setCategorias(
        [...categorias].sort((a, b) => {
          const aEhGeral = a.nome.toLowerCase().startsWith('geral')
          const bEhGeral = b.nome.toLowerCase().startsWith('geral')
          if (aEhGeral && !bEhGeral) return 1
          if (!aEhGeral && bEhGeral) return -1
          return 0
        })
      )
    }
    carregar()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro(null)

    if (!conteudo.trim()) {
      setErro(t('forum.escreveMensagem'))
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      setErro(t('forum.precisaSessaoCriar'))
      setLoading(false)
      return
    }

    let anexo: { url: string; nome: string; tipo: string } | null = null
    if (ficheiro) {
      const resultado = await enviarAnexoForum(ficheiro, userData.user.id)
      if ('erro' in resultado) {
        setErro(resultado.erro)
        setLoading(false)
        return
      }
      anexo = resultado
    }

    const { data, error } = await supabase
      .from('forum_topicos')
      .insert({
        autor_id: userData.user.id,
        categoria_id: categoriaId || null,
        comunidade_id: comunidadeId || null,
        titulo,
        conteudo,
        anexo_url: anexo?.url || null,
        anexo_nome: anexo?.nome || null,
        anexo_tipo: anexo?.tipo || null,
      })
      .select()
      .single()

    if (error) {
      setErro(error.message)
      setLoading(false)
      return
    }

    fetch('/api/notificar-feedback-forum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topicoId: data.id }),
    }).catch(() => {})

    router.push(`/forum/${data.id}`)
  }

  return (
    <section className="form-page">
      <h1>{t('forum.criarTituloPagina')}</h1>
      <p>{t('forum.precisaSessao')}</p>

      <form onSubmit={handleSubmit} className="form">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
          <label style={{ flex: '1 1 200px' }}>
            {t('forum.categoria')}
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">{t('forum.selecionarCategoria')}</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.nome}</option>
              ))}
            </select>
          </label>
          <NovaCategoriaForum
            onCriada={(nova) => {
              setCategorias((prev) =>
                [...prev, nova as ForumCategoria].sort((a, b) => {
                  const aEhGeral = a.nome.toLowerCase().startsWith('geral')
                  const bEhGeral = b.nome.toLowerCase().startsWith('geral')
                  if (aEhGeral && !bEhGeral) return 1
                  if (!aEhGeral && bEhGeral) return -1
                  return a.nome.localeCompare(b.nome)
                })
              )
              setCategoriaId((nova as ForumCategoria).id)
            }}
          />
        </div>
        {comunidades.length > 0 && (
          <label>
            {t('comueco.publicarPara')}
            <select value={comunidadeId} onChange={(e) => setComunidadeId(e.target.value)}>
              <option value="">{t('comueco.todos')}</option>
              {comunidades.map((c) => (
                <option key={c.id} value={c.id}>{t('comueco.exclusivoDe', { nome: c.nome })}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t('forum.tituloCampo')}
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        </label>
        <label>
          {t('forum.mensagem')}
          <EditorMensagemForum
            value={conteudo}
            onChange={setConteudo}
            placeholder={t('forum.placeholderMensagem')}
            minHeight={160}
            onErro={setErro}
          />
        </label>
        <SeletorAnexoForum onFicheiro={setFicheiro} />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('forum.aPublicar') : t('forum.publicarTopico')}
        </button>
        {erro && <p className="form-mensagem">{erro}</p>}
      </form>
    </section>
  )
}
