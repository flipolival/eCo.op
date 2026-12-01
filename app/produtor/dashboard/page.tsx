'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Produto, Encomenda, Perfil } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { indexarPorUserId } from '@/lib/relacoes'

type EncomendaPainel = Encomenda & { perfilComprador?: Pick<Perfil, 'user_id' | 'nome_exibicao'> }

export default function DashboardProdutorPage() {
  const router = useRouter()
  const { t } = useLocale()
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [notificarProcura, setNotificarProcura] = useState(false)
  const [aGuardarNotificacao, setAGuardarNotificacao] = useState(false)
  const [encomendasPendentes, setEncomendasPendentes] = useState<EncomendaPainel[]>([])
  const [minhasEncomendas, setMinhasEncomendas] = useState<EncomendaPainel[]>([])

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.push('/produtor/login')
        return
      }

      const { data: produtor } = await supabase
        .from('produtores')
        .select('id, notificar_procura_sem_resultado')
        .eq('user_id', userData.user.id)
        .single()

      let queryMinhasEncomendas = supabase
        .from('encomendas')
        .select('*, produtos(titulo)')
        .eq('comprador_id', userData.user.id)
        .in('estado', ['pendente', 'entregue'])
      if (produtor) {
        // Só interessam as encomendas feitas a outros produtores, não a si próprio.
        queryMinhasEncomendas = queryMinhasEncomendas.neq('produtor_id', produtor.id)
      }
      const { data: listaMinhasEncomendas } = await queryMinhasEncomendas.order('criado_em', { ascending: false })
      setMinhasEncomendas((listaMinhasEncomendas ?? []) as unknown as EncomendaPainel[])

      if (produtor) {
        setProdutorId(produtor.id)
        setNotificarProcura(!!produtor.notificar_procura_sem_resultado)
        const { data: listaProdutos } = await supabase
          .from('produtos')
          .select('*, produto_categorias(categoria_id)')
          .eq('produtor_id', produtor.id)
          .order('criado_em', { ascending: false })
        setProdutos((listaProdutos as Produto[]) || [])

        const { data: listaEncomendas } = await supabase
          .from('encomendas')
          .select('*, produtos(titulo)')
          .eq('produtor_id', produtor.id)
          .eq('estado', 'pendente')
          .order('criado_em', { ascending: false })

        const listaComPerfis = (listaEncomendas ?? []) as unknown as EncomendaPainel[]
        const idsCompradores = [...new Set(listaComPerfis.map((e) => e.comprador_id))]
        if (idsCompradores.length > 0) {
          const { data: perfisCompradores } = await supabase
            .from('perfis')
            .select('user_id, nome_exibicao')
            .in('user_id', idsCompradores)
          const mapaPerfis = indexarPorUserId(perfisCompradores as unknown as Perfil[])
          for (const enc of listaComPerfis) {
            enc.perfilComprador = mapaPerfis.get(enc.comprador_id)
          }
        }
        setEncomendasPendentes(listaComPerfis)
      }

      setLoading(false)
    }
    carregar()
  }, [router])

  if (loading) return <p>{t('segmao.aCarregar')}</p>

  async function handleAlternarNotificarProcura(valor: boolean) {
    if (!produtorId) return
    setAGuardarNotificacao(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('produtores')
      .update({ notificar_procura_sem_resultado: valor })
      .eq('id', produtorId)

    if (!error) {
      setNotificarProcura(valor)
    }
    setAGuardarNotificacao(false)
  }

  return (
    <section className="dashboard">
      <h1>{t('prod.painel')}</h1>

      <div className="dashboard-novo-produto">
        <h2>{t('prod.encomendasPorTratar')}</h2>
        {encomendasPendentes.length === 0 && <p className="empty-state">{t('prod.semEncomendasPendentes')}</p>}
        {encomendasPendentes.length > 0 && (
          <ul className="dashboard-produtos-lista">
            {encomendasPendentes.map((enc) => (
              <li key={enc.id}>
                <span>
                  <strong>{enc.produtos?.titulo || t('prod.disponiveis')}</strong>
                  {' · '}
                  {t('prod.de')} {enc.perfilComprador?.nome_exibicao || t('prod.utilizador')}
                </span>
              </li>
            ))}
          </ul>
        )}
        <a href="/produtor/encomendas" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
          {t('prod.verTodasEncomendas')}
        </a>
      </div>

      <div className="dashboard-novo-produto">
        <h2>{t('prod.meusProdutos')}</h2>
        {produtos.length === 0 && <p className="empty-state">{t('prod.aindaNaoTens')}</p>}
        <ul className="dashboard-produtos-lista">
          {produtos.slice(0, 3).map((produto) => (
            <li key={produto.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {produto.fotos && produto.fotos.length > 0 && (
                  // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
                  <img
                    src={produto.fotos[0]}
                    alt={produto.titulo}
                    style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4 }}
                  />
                )}
                <div>
                  <strong>{produto.titulo}</strong> —{' '}
                  {produto.quantidade_disponivel != null
                    ? `${produto.quantidade_disponivel} ${produto.unidade} ${t('prod.disponiveis')}`
                    : t('prod.semLimite')}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <a href="/produtor/produtos" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
          {t('prod.verTodosProdutos')}
        </a>
      </div>

      <div className="dashboard-novo-produto">
        <h2>{t('prod.minhasEncomendas')}</h2>
        {minhasEncomendas.length === 0 && <p className="empty-state">{t('prod.semEncomendasCompra')}</p>}
        {minhasEncomendas.length > 0 && (
          <ul className="dashboard-produtos-lista">
            {minhasEncomendas.map((enc) => (
              <li key={enc.id}>
                <span>{enc.produtos?.titulo || t('prod.disponiveis')}</span>
                <span
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '0.15rem 0.6rem',
                    borderRadius: '999px',
                    color: enc.estado === 'entregue' ? 'var(--sucesso)' : 'var(--aviso)',
                    background: enc.estado === 'entregue' ? 'var(--sucesso-bg)' : 'var(--aviso-bg)',
                  }}
                >
                  {enc.estado === 'entregue' ? t('prod.recebida') : t('enc.pendente')}
                </span>
              </li>
            ))}
          </ul>
        )}
        <a href="/minhas-encomendas" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
          {t('prod.verHistoricoEncomendas')}
        </a>
      </div>

      {produtorId && (
        <div className="dashboard-novo-produto">
          <h2>{t('prod.notificacoes')}</h2>
          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem', fontWeight: 'normal' }}>
            <input
              type="checkbox"
              checked={notificarProcura}
              disabled={aGuardarNotificacao}
              onChange={(e) => handleAlternarNotificarProcura(e.target.checked)}
            />
            Avisar-me se alguém pedir um produto indisponível
          </label>
          <Link href="/produtos/pedidos" style={{ display: 'inline-block', marginTop: '0.5rem', fontSize: '0.9rem' }}>
            Ver lista de produtos pedidos pela comunidade →
          </Link>
        </div>
      )}
    </section>
  )
}
