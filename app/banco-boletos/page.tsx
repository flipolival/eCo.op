'use client'

import { useEffect, useState } from 'react'
import { useLocale } from '@/lib/i18n'
import { createClient } from '@/lib/supabase'
import { obterSaldoAtual } from '@/lib/boletos'
import type { ServicoBoleto } from '@/lib/supabase'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { indexarPorUserId } from '@/lib/relacoes'

const CATEGORIAS = [
  { valor: 'criancas', nome: 'Cuidar de crianças' },
  { valor: 'idosos', nome: 'Cuidar de idosos' },
  { valor: 'animais', nome: 'Cuidar de animais' },
  { valor: 'aulas', nome: 'Aulas / explicações' },
  { valor: 'jardinagem', nome: 'Jardinagem' },
  { valor: 'informatica', nome: 'Informática' },
  { valor: 'outro', nome: 'Outro' },
]

export default function BancoBoletosPage() {
  const router = useRouter()
  const { t, tt } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [saldo, setSaldo] = useState<number | null>(null)
  const [servicos, setServicos] = useState<ServicoBoleto[]>([])
  const [loading, setLoading] = useState(true)
  const [filtroCategoria, setFiltroCategoria] = useState('')

  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('criancas')
  const [descricao, setDescricao] = useState('')
  const [boletosHora, setBoletosHora] = useState('1')
  const [aPublicar, setAPublicar] = useState(false)
  const [mostrarForm, setMostrarForm] = useState(false)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (userData.user) {
      setUserId(userData.user.id)
      const s = await obterSaldoAtual(userData.user.id)
      setSaldo(s)
    }

    const { data } = await supabase
      .from('boletos_servicos')
      .select('*')
      .eq('ativo', true)
      .order('criado_em', { ascending: false })

    let lista = (data as unknown as ServicoBoleto[]) || []
    const ids = [...new Set(lista.map((s) => s.user_id))]
    if (ids.length > 0) {
      const { data: perfis } = await supabase.from('perfis').select('*').in('user_id', ids)
      const mapa = indexarPorUserId(perfis)
      lista = lista.map((s) => ({ ...s, perfis: mapa.get(s.user_id) }))
    }

    setServicos(lista)
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
  }, [])

  async function publicarServico(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) {
      router.push('/login')
      return
    }
    setAPublicar(true)
    const supabase = createClient()
    const { error } = await supabase.from('boletos_servicos').insert({
      user_id: userId,
      titulo,
      categoria,
      descricao,
      boletos_por_hora: parseFloat(boletosHora) || 1,
    })

    if (!error) {
      setTitulo('')
      setDescricao('')
      setBoletosHora('1')
      setMostrarForm(false)
      await carregar()
    }
    setAPublicar(false)
  }

  if (loading) return <p>{t('segmao.aCarregar')}</p>

  const servicosFiltrados = filtroCategoria
    ? servicos.filter((s) => s.categoria === filtroCategoria)
    : servicos

  return (
    <section className="produtos-page">
      <div className="forum-header">
        <div>
          <h1>Banco de Boletos</h1>
          <p>
            Troca serviços por boletos — a moeda interna da comunidade. 1 boleto perde 1% do
            seu valor a cada 24h, para incentivar a troca em vez da acumulação.
          </p>
        </div>
        {userId && (
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--texto-suave)' }}>O teu saldo</p>
            <p style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: 'var(--terra)' }}>
              {saldo?.toFixed(2)} boletos
            </p>
            <Link href="/banco-boletos/carteira" style={{ fontSize: '0.85rem' }}>Ver carteira e histórico</Link>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', margin: '1.5rem 0' }}>
        <label style={{ flex: '1 1 200px' }}>
          Filtrar por categoria
          <select value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
            <option value="">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c.valor} value={c.valor}>{tt(c.nome)}</option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" onClick={() => setMostrarForm(!mostrarForm)}>
          {mostrarForm ? t('jeira.cancelar') : t('banco.oferecerServico')}
        </button>
        <Link
          href="/banco-boletos/trocas"
          className="btn btn-secondary"
          style={{ background: 'var(--verde-oliva)', color: 'white', borderColor: 'var(--verde-oliva)' }}
        >
          {t('bst.titulo')}
        </Link>
      </div>

      {mostrarForm && (
        <form onSubmit={publicarServico} className="form dashboard-novo-produto">
          <label>
            {t('banco.tituloServico')}
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required placeholder={t('ph.exMatematica')} />
          </label>
          <div className="form-row">
            <label>
              {t('produtos.categoria')}
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                {CATEGORIAS.map((c) => (
                  <option key={c.valor} value={c.valor}>{tt(c.nome)}</option>
                ))}
              </select>
            </label>
            <label>
              Boletos por hora
              <input type="number" step="0.5" min="0.5" value={boletosHora} onChange={(e) => setBoletosHora(e.target.value)} />
            </label>
          </div>
          <label>
            {t('editcomu.descricao')}
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Explica o que ofereces, disponibilidade, etc." />
          </label>
          <button type="submit" className="btn btn-primary" disabled={aPublicar}>
            {aPublicar ? t('jeira.aPublicar') : t('banco.publicarServico')}
          </button>
        </form>
      )}

      {servicosFiltrados.length === 0 && (
        <p className="empty-state">{t('vazio.servicosCategoria')}</p>
      )}

      <div className="produtos-grid">
        {servicosFiltrados.map((servico) => (
          <a key={servico.id} href={`/banco-boletos/${servico.id}`} className="produto-card">
            <div className="produto-info">
              <p className="forum-topico-categoria">{CATEGORIAS.find((c) => c.valor === servico.categoria)?.nome || servico.categoria}</p>
              <h3>{servico.titulo}</h3>
              <p className="produto-preco">{servico.boletos_por_hora} boletos / hora</p>
              <p className="produto-local">Por: {servico.perfis?.nome_exibicao || 'Utilizador'}</p>
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}
