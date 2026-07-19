'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { ForumCategoria } from '@/lib/supabase'
import SeletorAnexoForum from '@/components/SeletorAnexoForum'
import NovaCategoriaForum from '@/components/NovaCategoriaForum'
import EditorMensagemForum from '@/components/EditorMensagemForum'
import { enviarAnexoForum } from '@/lib/forumAnexos'

export default function NovoTopicoPage() {
  const [categorias, setCategorias] = useState<ForumCategoria[]>([])
  const [categoriaId, setCategoriaId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [conteudo, setConteudo] = useState('')
  const [ficheiro, setFicheiro] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data } = await supabase.from('forum_categorias').select('*').order('nome')
      setCategorias((data as ForumCategoria[]) || [])
    }
    carregar()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErro(null)

    if (!conteudo.trim()) {
      setErro('Escreve uma mensagem antes de publicar.')
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      setErro('Precisas de ter sessão iniciada para criar um tópico.')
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

    router.push(`/forum/${data.id}`)
  }

  return (
    <section className="form-page">
      <h1>Criar novo tópico</h1>
      <p>Precisas de ter sessão iniciada (como produtor ou consumidor registado) para publicar.</p>

      <form onSubmit={handleSubmit} className="form">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
          <label style={{ flex: '1 1 200px' }}>
            Categoria
            <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
              <option value="">Selecionar categoria</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.nome}</option>
              ))}
            </select>
          </label>
          <NovaCategoriaForum onCriada={(nova) => setCategorias((prev) => [...prev, nova as ForumCategoria].sort((a, b) => a.nome.localeCompare(b.nome)))} />
        </div>
        <label>
          Título
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        </label>
        <label>
          Mensagem
          <EditorMensagemForum
            value={conteudo}
            onChange={setConteudo}
            placeholder="Partilha a tua pergunta, dica ou experiência... (podes colar ou arrastar imagens diretamente para aqui)"
            minHeight={160}
            onErro={setErro}
          />
        </label>
        <SeletorAnexoForum onFicheiro={setFicheiro} />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'A publicar...' : 'Publicar tópico'}
        </button>
        {erro && <p className="form-mensagem">{erro}</p>}
      </form>
    </section>
  )
}
