'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Categoria } from '@/lib/supabase'

export default function PreferenciasNegocioPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [naoAutorizado, setNaoAutorizado] = useState(false)

  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState<string[]>([])
  const [frequenciaPreferida, setFrequenciaPreferida] = useState('')
  const [tamanhoTipico, setTamanhoTipico] = useState('')
  const [tamanhoTipicoUnidade, setTamanhoTipicoUnidade] = useState('kg')
  const [observacoes, setObservacoes] = useState('')

  const [aGuardar, setAGuardar] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const { data: perfil } = await supabase
        .from('perfis')
        .select('tipo')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil?.tipo !== 'negocio') {
        setNaoAutorizado(true)
        setLoading(false)
        return
      }

      setUserId(userData.user.id)

      const { data: listaCategorias } = await supabase.from('categorias').select('*').order('nome')
      setCategorias((listaCategorias as Categoria[]) || [])

      const { data: preferencias } = await supabase
        .from('preferencias_negocio')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (preferencias) {
        setFrequenciaPreferida(preferencias.frequencia_preferida || '')
        setTamanhoTipico(preferencias.tamanho_tipico_kg != null ? String(preferencias.tamanho_tipico_kg) : '')
        setTamanhoTipicoUnidade(preferencias.tamanho_tipico_unidade || 'kg')
        setObservacoes(preferencias.observacoes || '')
      }

      const { data: categoriasPreferidas } = await supabase
        .from('preferencias_negocio_categorias')
        .select('categoria_id')
        .eq('user_id', userData.user.id)

      setCategoriasSelecionadas((categoriasPreferidas || []).map((c: any) => c.categoria_id))
      setLoading(false)
    }
    carregar()
  }, [])

  function alternarCategoria(categoriaId: string) {
    setCategoriasSelecionadas((atuais) =>
      atuais.includes(categoriaId) ? atuais.filter((id) => id !== categoriaId) : [...atuais, categoriaId]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setMensagem(null)
    setErro(null)
    const supabase = createClient()

    // upsert: cria as preferências se ainda não existirem, ou atualiza-as
    const { error } = await supabase.from('preferencias_negocio').upsert({
      user_id: userId,
      frequencia_preferida: frequenciaPreferida || null,
      tamanho_tipico_kg: tamanhoTipico ? parseFloat(tamanhoTipico) : null,
      tamanho_tipico_unidade: tamanhoTipicoUnidade,
      observacoes: observacoes || null,
      atualizado_em: new Date().toISOString(),
    })

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Substitui as categorias preferidas: apaga as antigas e insere as novas
    await supabase.from('preferencias_negocio_categorias').delete().eq('user_id', userId)
    if (categoriasSelecionadas.length > 0) {
      const linhas = categoriasSelecionadas.map((categoriaId) => ({ user_id: userId, categoria_id: categoriaId }))
      const { error: erroCategorias } = await supabase.from('preferencias_negocio_categorias').insert(linhas)
      if (erroCategorias) {
        setErro('Preferências guardadas, mas houve um erro ao guardar as categorias: ' + erroCategorias.message)
        setAGuardar(false)
        return
      }
    }

    setMensagem('Preferências guardadas com sucesso.')
    setAGuardar(false)
  }

  if (loading) return <p>A carregar...</p>

  if (naoAutorizado) {
    return (
      <section className="form-page">
        <h1>Preferências de encomenda</h1>
        <p>Esta secção está disponível apenas para contas do tipo negócio.</p>
        <a href="/perfil" className="btn btn-secondary">Voltar ao perfil</a>
      </section>
    )
  }

  return (
    <section className="form-page">
      <h1>Preferências de encomenda</h1>
      <p>
        Define aqui as tuas preferências habituais. Os produtores podem ver estas
        informações no teu perfil, o que facilita o contacto e a combinação de encomendas.
      </p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          Frequência esperada de encomenda
          <select value={frequenciaPreferida} onChange={(e) => setFrequenciaPreferida(e.target.value)}>
            <option value="">Não especificada</option>
            <option value="pontual">Pontual (uma única vez)</option>
            <option value="semanal">Semanal</option>
            <option value="quinzenal">Quinzenal</option>
            <option value="mensal">Mensal</option>
            <option value="sazonal">Sazonal</option>
          </select>
        </label>

        <label>
          Volume de encomenda típico
          <input
            type="number"
            step="0.1"
            min="0"
            placeholder="Ex: 25"
            value={tamanhoTipico}
            onChange={(e) => setTamanhoTipico(e.target.value)}
          />
        </label>

        <label>
          Tipo de medida
          <select value={tamanhoTipicoUnidade} onChange={(e) => setTamanhoTipicoUnidade(e.target.value)}>
            <option value="kg">Quilos (kg)</option>
            <option value="litro">Litros</option>
            <option value="unidade">Unidades</option>
          </select>
        </label>

        <label>
          Categorias de produtos preferidas
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.4rem' }}>
            {categorias.map((cat) => (
              <label key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 'normal' }}>
                <input
                  type="checkbox"
                  checked={categoriasSelecionadas.includes(cat.id)}
                  onChange={() => alternarCategoria(cat.id)}
                />
                {cat.nome}
              </label>
            ))}
          </div>
          {categorias.length === 0 && <p className="form-mensagem">Sem categorias disponíveis.</p>}
        </label>

        <label>
          Produtos preferidos / outras notas (opcional)
          <textarea
            rows={3}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex: interessado sobretudo em produtos hortícolas e ovos, entrega preferencialmente à quarta-feira..."
          />
        </label>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar preferências'}
          </button>
          <a href="/perfil" className="btn btn-secondary">Voltar ao perfil</a>
        </div>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
