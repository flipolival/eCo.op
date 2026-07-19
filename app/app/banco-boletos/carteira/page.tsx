'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { obterSaldoAtual, obterDiasSemUso } from '@/lib/boletos'
import CestoBoletos from '@/components/CestoBoletos'

const NOMES_TIPO: Record<string, string> = {
  credito: 'Recebido',
  debito: 'Pago',
  bonus_inicial: 'Bónus de boas-vindas',
  depreciacao: 'Depreciação',
}

export default function CarteiraBoletosPage() {
  const [saldo, setSaldo] = useState<number | null>(null)
  const [diasSemUso, setDiasSemUso] = useState<number | null>(null)
  const [transacoes, setTransacoes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const [pesquisa, setPesquisa] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }

      const s = await obterSaldoAtual(userData.user.id)
      setSaldo(s)

      const d = await obterDiasSemUso(userData.user.id)
      setDiasSemUso(d)

      const { data } = await supabase
        .from('boletos_transacoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .order('criado_em', { ascending: false })
        .limit(500)

      setTransacoes(data || [])
      setLoading(false)
    }
    carregar()
  }, [])

  const transacoesFiltradas = transacoes.filter((t) => {
    if (filtroTipo && t.tipo !== filtroTipo) return false

    if (dataInicio && new Date(t.criado_em) < new Date(dataInicio)) return false
    if (dataFim) {
      const fimDoDia = new Date(dataFim)
      fimDoDia.setHours(23, 59, 59, 999)
      if (new Date(t.criado_em) > fimDoDia) return false
    }

    if (pesquisa.trim()) {
      const termo = pesquisa.trim().toLowerCase()
      const nomeTipo = (NOMES_TIPO[t.tipo] || t.tipo).toLowerCase()
      const descricao = (t.descricao || '').toLowerCase()
      if (!nomeTipo.includes(termo) && !descricao.includes(termo)) return false
    }

    return true
  })

  function limparFiltros() {
    setPesquisa('')
    setFiltroTipo('')
    setDataInicio('')
    setDataFim('')
  }

  const temFiltrosAtivos = pesquisa || filtroTipo || dataInicio || dataFim

  if (loading) return <p>A carregar...</p>

  return (
    <section className="form-page" style={{ maxWidth: '600px' }}>
      <h1>A minha carteira</h1>

      <div className="produtor-box" style={{ textAlign: 'center' }}>
        <p style={{ margin: 0, color: 'var(--texto-suave)' }}>Saldo atual</p>
        <p style={{ margin: 0, fontSize: '2rem', fontWeight: 700, color: 'var(--terra)' }}>
          {saldo?.toFixed(2)} boletos
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
          Perde 1% de valor a cada 24h — usa os teus boletos!
        </p>
        <CestoBoletos diasSemUso={diasSemUso} />
      </div>

      <h2 style={{ marginTop: '1.5rem' }}>Histórico</h2>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', margin: '0.5rem 0 1rem' }}>
        <label style={{ flex: '2 1 200px' }}>
          Pesquisar
          <input
            type="text"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder="Ex: troca, empréstimo, encomenda..."
          />
        </label>
        <label style={{ flex: '1 1 140px' }}>
          Tipo
          <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(NOMES_TIPO).map(([valor, nome]) => (
              <option key={valor} value={valor}>{nome}</option>
            ))}
          </select>
        </label>
        <label style={{ flex: '1 1 140px' }}>
          De
          <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
        </label>
        <label style={{ flex: '1 1 140px' }}>
          Até
          <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
        </label>
        {temFiltrosAtivos && (
          <button type="button" className="btn btn-secondary" onClick={limparFiltros}>
            Limpar filtros
          </button>
        )}
      </div>

      {temFiltrosAtivos && (
        <p style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
          {transacoesFiltradas.length} de {transacoes.length} transações encontradas.
        </p>
      )}

      {transacoes.length === 0 && <p className="empty-state">Ainda não há transações.</p>}
      {transacoes.length > 0 && transacoesFiltradas.length === 0 && (
        <p className="empty-state">Nenhuma transação corresponde aos filtros escolhidos.</p>
      )}
      <ul className="forum-lista-respostas">
        {transacoesFiltradas.map((t) => (
          <li key={t.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{NOMES_TIPO[t.tipo] || t.tipo}</p>
                {t.descricao && <p style={{ margin: '0.1rem 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>{t.descricao}</p>}
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--texto-suave)' }}>
                  {new Date(t.criado_em).toLocaleString('pt-PT')}
                  {t.saldo_antes != null && <> · Saldo antes: {t.saldo_antes.toFixed(2)} boletos</>}
                </p>
              </div>
              <p style={{ margin: 0, fontWeight: 700, color: t.valor >= 0 ? 'var(--verde-oliva)' : 'var(--terra)' }}>
                {t.valor >= 0 ? '+' : ''}{t.valor.toFixed(3)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <a href="/banco-boletos" className="btn btn-secondary" style={{ marginTop: '1rem' }}>Voltar ao Banco de Boletos</a>
    </section>
  )
}
