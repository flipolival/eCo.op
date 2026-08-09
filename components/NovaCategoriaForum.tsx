'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

function gerarSlug(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9]+/g, '-')     // espaços/símbolos -> hífen
    .replace(/^-+|-+$/g, '')         // remove hífens no início/fim
}

export default function NovaCategoriaForum({ onCriada }: { onCriada?: (categoria: { id: string; nome: string; slug: string; descricao: string | null }) => void } = {}) {
  const { t } = useLocale()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const router = useRouter()

  async function handleSubmit() {
    setErro('')

    if (!nome.trim()) {
      setErro(t('ncg.daNome'))
      return
    }

    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setErro(t('ncg.precisaSessao'))
      return
    }

    const slug = gerarSlug(nome)
    if (!slug) {
      setErro(t('ncg.nomeInvalido'))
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
      setErro(t('ncg.naoFoiPossivel') + error.message)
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
        {t('ncg.novaCategoria')}
      </button>
    )
  }

  return (
    // Nota: propositadamente um <div>, não um <form> — este componente é
    // sempre usado dentro do formulário maior da página (criar tópico), e
    // um <form> aninhado dentro de outro é HTML inválido: o evento de
    // submit propaga para o formulário exterior e dispara os dois
    // onSubmit no mesmo clique.
    <div
      className="form"
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '1rem' }}
    >
      <label style={{ flex: '1 1 200px' }}>
        {t('ncg.nomeCategoria')}
        <input
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSubmit()
            }
          }}
          placeholder={t('ncf.placeholderNome')}
          required
        />
      </label>
      <label style={{ flex: '2 1 260px' }}>
        {t('ncf.descricaoOpcional')}
        <input
          type="text"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleSubmit()
            }
          }}
          placeholder={t('ncf.placeholderDescricao')}
        />
      </label>
      <button type="button" className="btn btn-primary" disabled={aEnviar} onClick={handleSubmit}>
        {aEnviar ? t('ncg.aCriar') : t('ncg.criarCategoria')}
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => setAberto(false)}>
        {t('ncg.cancelar')}
      </button>
      {erro && (
        <p className="form-mensagem form-mensagem--erro" style={{ flexBasis: '100%' }}>{erro}</p>
      )}
    </div>
  )
}