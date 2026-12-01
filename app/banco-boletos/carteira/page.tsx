'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { obterSaldoAtual, obterDiasSemUso } from '@/lib/boletos'
import CestoBoletos from '@/components/CestoBoletos'
import { useLocale } from '@/lib/i18n'
import { formatarDataHora } from '@/lib/formatarData'
import { useRouter } from 'next/navigation'

const NOMES_TIPO: Record<string, string> = {
  credito: 'Recebido',
  debito: 'Pago',
  bonus_inicial: 'Bónus de boas-vindas',
  depreciacao: 'Depreciação',
}

type Transacao = {
  id: string
  tipo: string
  valor: number
  descricao: string | null
  criado_em: string
  saldo_antes?: number | null
}

export default function CarteiraBoletosPage() {
  const router = useRouter()
  const { t, idioma } = useLocale()
  const NOMES_TIPO_T: Record<string, string> = { credito: t('cart.recebido'), debito: t('cart.pago'), bonus_inicial: t('cart.bonusInicial'), depreciacao: t('cart.depreciacao') }
  const [saldo, setSaldo] = useState<number | null>(null)
  const [diasSemUso, setDiasSemUso] = useState<number | null>(null)
  const [transacoes, setTransacoes] = useState<Transacao[]>([])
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
        router.push('/login')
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

      setTransacoes((data ?? []) as unknown as Transacao[])
      setLoading(false)
    }
    carregar()
  }, [router])

  const transacoesFiltradas = transacoes.filter((tx) => {
    if (filtroTipo && tx.tipo !== filtroTipo) return false

    if (dataInicio && new Date(tx.criado_em) < new Date(dataInicio)) return false
    if (dataFim) {
      const fimDoDia = new Date(dataFim)
      fimDoDia.setHours(23, 59, 59, 999)
      if (new Date(tx.criado_em) > fimDoDia) return false
    }

    if (pesquisa.trim()) {
      const termo = pesquisa.trim().toLowerCase()
      const nomeTipo = (NOMES_TIPO[tx.tipo] || tx.tipo).toLowerCase()
      const descricao = (tx.descricao || '').toLowerCase()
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

  if (loading) return <p>{t('cart.aCarregar')}</p>

  return (
    <section className="form-page" style={{ maxWidth: '600px' }}>
      <h1>{t('cart.titulo')}</h1>

      <div className="produtor-box" style={{ textAlign: 'center' }}>
        <p style={{ margin: 0, color: 'var(--texto-suave)' }}>{t('cart.saldoAtual')}</p>
        <p style={{ margin: 0, fontSize: '2rem', fontWeight: 700, color: 'var(--terra)' }}>
          {saldo?.toFixed(2)} {t('cart.boletos')}
        </p>
        <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', whiteSpace: 'pre-line' }}>
          {t('cart.avisoDepreciacao')}
        </p>
        <CestoBoletos diasSemUso={diasSemUso} />
      </div>

      <h2 style={{ marginTop: '1.5rem' }}>{t('cart.historico')}</h2>

      <div className="form" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0.75rem', margin: '0.5rem 0 1rem' }}>
        <label style={{ flex: '2 1 200px' }}>
          {t('cart.pesquisar')}
          <input
            type="text"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder={t('cart.placeholderPesquisa')}
          />
        </label>
        <label style={{ flex: '1 1 140px' }}>
          {t('cart.tipo')}
          <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
            <option value="">{t('cart.todos')}</option>
            {Object.entries(NOMES_TIPO_T).map(([valor, nome]) => (
              <option key={valor} value={valor}>{nome}</option>
            ))}
          </select>
        </label>
        <label style={{ flex: '1 1 140px' }}>
          {t('cart.de')}
          <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
        </label>
        <label style={{ flex: '1 1 140px' }}>
          {t('cart.ate')}
          <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
        </label>
        {temFiltrosAtivos && (
          <button type="button" className="btn btn-secondary" onClick={limparFiltros}>
            {t('cart.limparFiltros')}
          </button>
        )}
      </div>

      {temFiltrosAtivos && (
        <p style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
          {transacoesFiltradas.length} {t('cart.transacoesEncontradas').replace('{total}', String(transacoes.length))}
        </p>
      )}

      {transacoes.length === 0 && <p className="empty-state">{t('cart.aindaNaoHa')}</p>}
      {transacoes.length > 0 && transacoesFiltradas.length === 0 && (
        <p className="empty-state">{t('cart.nenhumaCorresponde')}</p>
      )}
      <ul className="forum-lista-respostas">
        {transacoesFiltradas.map((tx) => (
          <li key={tx.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{NOMES_TIPO_T[tx.tipo] || tx.tipo}</p>
                {tx.descricao && <p style={{ margin: '0.1rem 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>{tx.descricao}</p>}
                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--texto-suave)' }}>
                  {formatarDataHora(tx.criado_em, idioma)}
                  {tx.saldo_antes != null && <> · {t('cart.saldoAntes')} {tx.saldo_antes.toFixed(2)} {t('cart.boletos')}</>}
                </p>
              </div>
              <p style={{ margin: 0, fontWeight: 700, color: tx.valor >= 0 ? 'var(--verde-oliva)' : 'var(--terra)' }}>
                {tx.valor >= 0 ? '+' : ''}{tx.valor.toFixed(3)}
              </p>
            </div>
          </li>
        ))}
      </ul>

    </section>
  )
}
