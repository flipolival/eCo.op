'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { listarCooperativasDoMembro } from '@/lib/cooperativasMembro'

type CooperativaLista = {
  id: string
  nome: string
  descricao: string | null
  foto_url: string | null
}

// Pedido ainda não confirmado: pela própria cooperativa (por email) ou por um administrador.
type PedidoPendente = { nome: string; aguarda: 'cooperativa' | 'admin' }

const botaoGrelha: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  width: '100%',
  minHeight: '3rem',
  boxSizing: 'border-box',
  margin: 0,
}

// Lista "As minhas cooperativas": cada cooperativa é um botão que abre o seu
// perfil (/cooperativas/[id]), onde estão os restantes botões e os membros.
// Mostra apenas o nome de cada cooperativa.
export default function MinhasCooperativasPage() {
  const { t } = useLocale()
  const [cooperativas, setCooperativas] = useState<CooperativaLista[]>([])
  const [pendentes, setPendentes] = useState<PedidoPendente[]>([])
  const [loading, setLoading] = useState(true)
  const [admin, setAdmin] = useState<{ ehAdmin: boolean; pedidos: number }>({ ehAdmin: false, pedidos: 0 })

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      const userId = userData.user.id

      // Todas as cooperativas de que sou membro confirmado.
      const minhas = await listarCooperativasDoMembro(supabase, userId)
      setCooperativas(minhas)

      // Pedidos por confirmar (cada pessoa pode ter vários ao mesmo tempo).
      const lista: PedidoPendente[] = []
      const jaListados = new Set<string>()
      const juntar = (nome: string, aguarda: 'cooperativa' | 'admin') => {
        const chave = nome.toLowerCase()
        if (jaListados.has(chave) || minhas.some((c) => c.nome.toLowerCase() === chave)) return
        jaListados.add(chave)
        lista.push({ nome, aguarda })
      }

      const { data: pedidos } = await supabase
        .from('cooperativa_pedidos')
        .select('cooperativas(nome)')
        .eq('user_id', userId)
        .eq('estado', 'pendente')
      for (const p of (pedidos || []) as unknown as { cooperativas: { nome: string } | { nome: string }[] | null }[]) {
        const c = Array.isArray(p.cooperativas) ? p.cooperativas[0] : p.cooperativas
        if (c) juntar(c.nome, 'cooperativa')
      }

      const { data: registos } = await supabase
        .from('cooperativa_registos')
        .select('nome')
        .eq('user_id', userId)
        .eq('estado', 'pendente')
      for (const r of (registos || []) as { nome: string }[]) juntar(r.nome, 'admin')

      // Pedido feito ao criar a conta ou no perfil (ainda sem cooperativa confirmada).
      const { data: perfil } = await supabase
        .from('perfis')
        .select('cooperativa_nome, cooperativa_confirmada')
        .eq('user_id', userId)
        .maybeSingle()
      if (perfil?.cooperativa_nome && !perfil.cooperativa_confirmada) juntar(perfil.cooperativa_nome, 'admin')

      setPendentes(lista)

      // Se administro alguma cooperativa, mostra quantos pedidos de entrada esperam resposta.
      try {
        const r = await fetch('/api/cooperativa/pedidos-pendentes')
        if (r.ok) {
          const dados = await r.json()
          setAdmin({ ehAdmin: !!dados.ehAdmin, pedidos: (dados.pedidos || []).length })
        }
      } catch {
        // Sem esta informação a página funciona na mesma.
      }
      setLoading(false)
    }
    carregar()
  }, [])

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('coop.tituloLista')}</h1>
      <p>{t('coop.introCooperativas')}</p>

      {cooperativas.length === 0 && pendentes.length === 0 && (
        <>
          <p>{t('coop.naoIndicaste')}</p>
          <a href="/perfil/editar" className="btn btn-primary">{t('coop.editarPerfil')}</a>
        </>
      )}

      {pendentes.map((p) => (
        <div key={p.nome} className="produtor-box">
          <p style={{ margin: 0 }}>
            {t('coop.membroDe')} <strong>{p.nome}</strong>
          </p>
          <p className="form-mensagem">{p.aguarda === 'cooperativa' ? t('mcoop.aguardaCooperativa') : t('coop.aguardaAdmin')}</p>
        </div>
      ))}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', margin: '1rem 0' }}>
        {cooperativas.map((c) => (
          <a
            key={c.id}
            href={`/cooperativas/${c.id}`}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textAlign: 'left', width: '100%' }}
          >
            {c.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote logo, host not configured for next/image
              <img
                src={c.foto_url}
                alt=""
                loading="lazy"
                style={{ width: 48, height: 48, flexShrink: 0, objectFit: 'contain', background: '#fff', borderRadius: 8 }}
              />
            ) : (
              <span
                aria-hidden="true"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: 'var(--creme-escuro)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {c.nome ? c.nome[0].toUpperCase() : '?'}
              </span>
            )}
            <strong>{c.nome}</strong>
          </a>
        ))}
      </div>

      {admin.ehAdmin && (
        <a href="/perfil/cooperativa/pedidos" className="btn btn-primary" style={{ ...botaoGrelha, margin: '0 0 1rem' }}>
          {t('pedcoop.botao')}
          {admin.pedidos > 0 ? ` (${admin.pedidos})` : ''}
        </a>
      )}

      <a href="/cooperativas" className="btn btn-secondary" style={{ ...botaoGrelha, margin: '0 0 1rem' }}>
        {t('mcoop.verRegistadas')}
      </a>

      <h2 style={{ marginTop: '2rem' }}>{t('mcoop.outrasAcoes')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
        <a href="/perfil/cooperativa/entrar" className="btn btn-secondary" style={botaoGrelha}>
          {t('mcoop.botaoEntrar')}
        </a>
        <a href="/perfil/cooperativa/registar" className="btn btn-primary" style={botaoGrelha}>
          {t('mcoop.botaoRegistar')}
        </a>
      </div>
    </section>
  )
}
