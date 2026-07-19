'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

const SECCOES = [
  { chave: 'mercado' as const, titulo: 'Mercado', descricao: 'Produtos de produtores locais, encomendas e o mapa de produtores.' },
  { chave: 'banco_servicos' as const, titulo: 'Banco de Serviços', descricao: 'Trocar horas de serviço por boletos com outros utilizadores.' },
  { chave: 'biblioteca' as const, titulo: 'Biblioteca de Coisas', descricao: 'Emprestar e pedir emprestados objetos à comunidade.' },
  { chave: 'cadeia_circular' as const, titulo: 'Roteiro de Materiais', descricao: 'Matérias-primas, transformação, distribuição e reutilização de resíduos.' },
]

type Preferencias = {
  mercado: boolean
  banco_servicos: boolean
  biblioteca: boolean
  cadeia_circular: boolean
}

const PREFERENCIAS_OMISSAO: Preferencias = {
  mercado: true,
  banco_servicos: true,
  biblioteca: true,
  cadeia_circular: true,
}

export default function PreferenciasSeccoesPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [preferencias, setPreferencias] = useState<Preferencias>(PREFERENCIAS_OMISSAO)
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [guardado, setGuardado] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()

      if (!userData.user) {
        window.location.href = '/login'
        return
      }
      setUserId(userData.user.id)

      const { data } = await supabase
        .from('preferencias_secoes')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (data) {
        setPreferencias({
          mercado: data.mercado ?? true,
          banco_servicos: data.banco_servicos ?? true,
          biblioteca: data.biblioteca ?? true,
          cadeia_circular: data.cadeia_circular ?? true,
        })
      }
      setLoading(false)
    }
    carregar()
  }, [])

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setGuardado(false)
    const supabase = createClient()

    await supabase
      .from('preferencias_secoes')
      .upsert({ user_id: userId, ...preferencias }, { onConflict: 'user_id' })

    // Desativar uma secção desativa também as notificações correspondentes
    // (nunca as volta a ligar sozinho ao reativar a secção — isso continua
    // a ser escolha da pessoa em "Preferências de notificações").
    const notificacoesParaDesligar: Record<string, boolean> = {}
    if (!preferencias.mercado) notificacoesParaDesligar.encomendas_mercado = false
    if (!preferencias.mercado) notificacoesParaDesligar.novos_produtos = false
    if (!preferencias.banco_servicos) notificacoesParaDesligar.pedidos_servicos = false
    if (!preferencias.banco_servicos) notificacoesParaDesligar.novos_servicos = false
    if (!preferencias.biblioteca) notificacoesParaDesligar.pedidos_biblioteca = false
    if (!preferencias.biblioteca) notificacoesParaDesligar.novos_itens_biblioteca = false
    if (!preferencias.cadeia_circular) notificacoesParaDesligar.novos_materiais_circulares = false

    if (Object.keys(notificacoesParaDesligar).length > 0) {
      await supabase
        .from('preferencias_notificacoes')
        .upsert({ user_id: userId, ...notificacoesParaDesligar }, { onConflict: 'user_id' })
    }

    // Avisa o resto da app (o menu) para reler as preferências sem
    // precisar de recarregar a página.
    window.dispatchEvent(new Event('preferencias-seccoes-atualizadas'))

    setAGuardar(false)
    setGuardado(true)
  }

  if (loading) return <p>A carregar...</p>

  return (
    <section className="form-page">
      <h1>Secções visíveis</h1>
      <p>
        Desativa aqui as secções da app que não usas — deixam de aparecer no teu menu, mas
        continuam disponíveis para o resto da comunidade. Desativar uma secção desliga também
        as notificações relacionadas com ela.
      </p>

      <form onSubmit={handleGuardar} className="form">
        {SECCOES.map((sec) => (
          <label key={sec.chave} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
            <input
              type="checkbox"
              checked={preferencias[sec.chave]}
              onChange={(e) => setPreferencias({ ...preferencias, [sec.chave]: e.target.checked })}
              style={{ marginTop: '0.3rem' }}
            />
            <span>
              <strong>{sec.titulo}</strong>
              <br />
              <small style={{ color: 'var(--texto-suave)' }}>{sec.descricao}</small>
            </span>
          </label>
        ))}

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar'}
          </button>
          <a href="/perfil" className="btn btn-secondary">Voltar ao perfil</a>
        </div>
        {guardado && <p className="form-mensagem">Preferências guardadas.</p>}
      </form>
    </section>
  )
}
