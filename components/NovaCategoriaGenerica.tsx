'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

function gerarValor(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9]+/g, '-')     // espaços/símbolos -> hífen
    .replace(/^-+|-+$/g, '')         // remove hífens no início/fim
}

type Categoria = { valor: string; nome: string; id?: string }

type Props = {
  tabela: string
  onCriada: (categoria: Categoria) => void
  pequeno?: boolean
  // Nome da coluna que guarda o identificador da categoria — a maioria
  // das tabelas usa "valor", mas a tabela de categorias do Mercado usa
  // "slug".
  colunaValor?: string
  // Só a tabela categorias (Mercado) tem coluna "tipo", para associar
  // a nova categoria ao separador ativo (produtos/serviços/2ª mão).
  tipo?: string
}

export default function NovaCategoriaGenerica({ tabela, onCriada, pequeno = false, colunaValor = 'valor', tipo }: Props) {
  const { t } = useLocale()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')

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

    const valor = gerarValor(nome)
    if (!valor) {
      setErro(t('ncg.nomeInvalido'))
      return
    }

    setAEnviar(true)
    const { data, error } = await supabase
      .from(tabela)
      .insert({ [colunaValor]: valor, nome: nome.trim(), ...(tipo ? { tipo } : {}) })
      .select()
      .single()
    setAEnviar(false)

    if (error) {
      setErro(t('ncg.naoFoiPossivel') + error.message)
      return
    }

    onCriada({ valor, nome: nome.trim(), id: data?.id })
    setNome('')
    setAberto(false)
  }

  if (!aberto) {
    return (
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setAberto(true)}
        style={pequeno ? { padding: '0.3rem 0.7rem', fontSize: '0.8rem' } : undefined}
      >
        {t('ncg.novaCategoria')}
      </button>
    )
  }

  return (
    // Nota: propositadamente um <div>, não um <form> — este componente é
    // sempre usado dentro do formulário maior da página (ex: criar/editar
    // produto), e um <form> aninhado dentro de outro é HTML inválido: o
    // evento de submit propaga para o formulário exterior e dispara os
    // dois onSubmit no mesmo clique.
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
          placeholder={t('ncg.placeholder')}
          required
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
