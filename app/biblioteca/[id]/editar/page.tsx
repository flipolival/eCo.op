'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'

const CATEGORIAS = [
  { valor: 'ferramentas', nome: 'Ferramentas' },
  { valor: 'jardim', nome: 'Jardim' },
  { valor: 'cozinha', nome: 'Cozinha' },
  { valor: 'eletronica', nome: 'Eletrónica' },
  { valor: 'desporto', nome: 'Desporto' },
  { valor: 'outro', nome: 'Outro' },
]

export default function EditarItemPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [naoAutorizado, setNaoAutorizado] = useState(false)

  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('ferramentas')
  const [descricao, setDescricao] = useState('')
  const [taxaDesgaste, setTaxaDesgaste] = useState('0')
  const [tipoTaxa, setTipoTaxa] = useState('total')
  const [disponivel, setDisponivel] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        router.push('/login')
        return
      }

      const { data: item } = await supabase
        .from('biblioteca_itens')
        .select('*')
        .eq('id', params.id)
        .maybeSingle()

      if (!item || item.user_id !== userData.user.id) {
        setNaoAutorizado(true)
        setLoading(false)
        return
      }

      setTitulo(item.titulo)
      setCategoria(item.categoria)
      setDescricao(item.descricao || '')
      setTaxaDesgaste(String(item.taxa_desgaste || 0))
      setTipoTaxa(item.tipo_taxa || 'total')
      setDisponivel(item.disponivel)
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setAGuardar(true)
    setErro('')

    const supabase = createClient()
    const { error } = await supabase
      .from('biblioteca_itens')
      .update({
        titulo,
        categoria,
        descricao,
        taxa_desgaste: parseFloat(taxaDesgaste) || 0,
        tipo_taxa: tipoTaxa,
        disponivel,
        atualizado_em: new Date().toISOString(),
      })
      .eq('id', params.id)

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    setAGuardar(false)
    router.push(`/biblioteca/${params.id}`)
  }

  async function eliminarItem() {
    if (!window.confirm('Eliminar este item? Esta ação não pode ser desfeita.')) return

    const supabase = createClient()
    await supabase.from('biblioteca_itens').delete().eq('id', params.id)
    router.push('/biblioteca')
  }

  if (loading) return <p>A carregar...</p>
  if (naoAutorizado) return <p>Não tens permissão para editar este item.</p>

  return (
    <section className="form-page">
      <h1>Editar item</h1>

      <form onSubmit={guardar} className="form">
        <label>
          Título do item
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        </label>
        <div className="form-row">
          <label>
            Categoria
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              {CATEGORIAS.map((c) => (
                <option key={c.valor} value={c.valor}>{c.nome}</option>
              ))}
            </select>
          </label>
          <label>
            Taxa de desgaste (boletos)
            <input type="number" step="0.5" min="0" value={taxaDesgaste} onChange={(e) => setTaxaDesgaste(e.target.value)} />
          </label>
          <label>
            Tipo de taxa
            <select value={tipoTaxa} onChange={(e) => setTipoTaxa(e.target.value)}>
              <option value="total">Valor total (fixo)</option>
              <option value="dia">Por dia</option>
              <option value="semana">Por semana</option>
              <option value="mes">Por mês</option>
            </select>
          </label>
        </div>
        <label>
          Descrição
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
          <input type="checkbox" checked={disponivel} onChange={(e) => setDisponivel(e.target.checked)} />
          Disponível para empréstimo agora
        </label>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar alterações'}
          </button>
          <button type="button" className="btn btn-secondary" style={{ color: '#b5652a', borderColor: '#b5652a' }} onClick={eliminarItem}>
            Eliminar item
          </button>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
