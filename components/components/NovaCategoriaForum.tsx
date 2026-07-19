'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

function gerarSlug(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9]+/g, '-')     // espaços/símbolos -> hífen
    .replace(/^-+|-+$/g, '')         // remove hífens no início/fim
}

export default function NovaCategoriaForum({ onCriada }: { onCriada?: (categoria: { id: string; nome: string; slug: string; descricao: string | null }) => void } = {}) {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (!nome.trim()) {
      setErro('Dá um nome à categoria.')
      return
    }

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setErro('Precisas de iniciar sessão para criar uma categoria.')
      return
    }

    const slug = gerarSlug(nome)
    if (!slug) {
      setErro('O nome da categoria tem de conter pelo menos uma letra ou número.')
      return
    }

    setAEnviar(true)
    const { data, error } = await supabase
      .from('forum_categorias')
      .insert({
        nome: nome.trim(),
        slug,
        descricao: descricao.trim() || null,
      })
      .select('*')
      .single()
    setAEnviar(false)

    if (error) {
      setErro('Não foi possível criar a categoria: ' + error.message)
      return
    }

    setNome('')
    setDescricao('')
    setAberto(false)
    if (onCriada && data) {
      onCriada(data)
    } else {
      router.refresh()
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setAberto(true)}
        style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
      >
        + Nova categoria
      </button>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="form"
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '1rem' }}
    >
      <label style={{ flex: '1 1 200px' }}>
        Nome da categoria
        <input
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Sementes e viveiros"
          required
        />
      </label>
      <label style={{ flex: '2 1 260px' }}>
        Descrição (opcional)
        <input
          type="text"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Uma frase curta sobre o que se discute aqui"
        />
      </label>
      <button type="submit" className="btn btn-primary" disabled={aEnviar}>
        {aEnviar ? 'A criar...' : 'Criar categoria'}
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => setAberto(false)}>
        Cancelar
      </button>
      {erro && (
        <p className="form-mensagem form-mensagem--erro" style={{ flexBasis: '100%' }}>{erro}</p>
      )}
    </form>
  )
}