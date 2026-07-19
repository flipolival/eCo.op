'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

const SECCOES = [
  { chave: 'mercado' as const, titulo: 'Mercado', descricao: 'Produtos de produtores locais, encomendas e o mapa de produtores.' },
  { chave: 'banco_servicos' as const, titulo: 'Banco de Serviços', descricao: 'Trocar horas de serviço por boletos com outros utilizadores.' },
  { chave: 'biblioteca' as const, titulo: 'Biblioteca de Coisas', descricao: 'Emprestar e pedir emprestados objetos à comunidade.' },
  { chave: 'cadeia_circular' as const, titulo: 'Roteiro de Materiais', descricao: 'Matérias-primas, transformação, distribuição e reutilização de resíduos.' },
]

const ICONES_CABECALHO = [
  { chave: 'mercado' as const, icone: '🛒', titulo: 'Mercado' },
  { chave: 'banco_servicos' as const, icone: '🕒', titulo: 'Banco de Serviços' },
  { chave: 'biblioteca' as const, icone: '📦', titulo: 'Biblioteca de Coisas' },
  { chave: 'cadeia_circular' as const, icone: '♻️', titulo: 'Roteiro de Materiais' },
  { chave: 'forum' as const, icone: '💬', titulo: 'Fórum' },
  { chave: 'mensagens' as const, icone: '✉️', titulo: 'Mensagens' },
  { chave: 'notificacoes' as const, icone: '🔔', titulo: 'Notificações' },
]

type Preferencias = {
  mercado: boolean
  banco_servicos: boolean
  biblioteca: boolean
  cadeia_circular: boolean
  forum: boolean
  mensagens: boolean
  notificacoes: boolean
}

const PREFERENCIAS_OMISSAO: Preferencias = {
  mercado: true,
  banco_servicos: true,
  biblioteca: true,
  cadeia_circular: true,
  forum: true,
  mensagens: true,
  notificacoes: true,
}

export default function PreferenciasSeccoesPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [preferencias, setPreferencias] = useState<Preferencias>(PREFERENCIAS_OMISSAO)
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [erro, setErro] = useState('')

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
          forum: data.forum ?? true,
          mensagens: data.mensagens ?? true,
          notificacoes: data.notificacoes ?? true,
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
    setErro('')
    const supabase = createClient()

    const { error: erroSeccoes } = await supabase
      .from('preferencias_secoes')
      .upsert({ user_id: userId, ...preferencias }, { onConflict: 'user_id' })

    if (erroSeccoes) {
      setErro('Não foi possível guardar: ' + erroSeccoes.message)
      setAGuardar(false)
      return
    }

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
    if (!preferencias.cadeia_circular) notificacoesParaDesligar.pedidos_circular = false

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

        <hr style={{ border: 'none', borderTop: '1px solid var(--borda)', margin: '0.5rem 0' }} />

        <p style={{ margin: 0 }}>
          <strong>Ícones do cabeçalho (telemóvel)</strong>
          <br />
          <small style={{ color: 'var(--texto-suave)' }}>
            Escolhe que ícones de acesso rápido aparecem no topo da app quando usada no telemóvel.
          </small>
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          {ICONES_CABECALHO.map((icone) => (
            <label key={icone.chave} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flex: '0 0 auto' }}>
              <input
                type="checkbox"
                checked={preferencias[icone.chave]}
                onChange={(e) => setPreferencias({ ...preferencias, [icone.chave]: e.target.checked })}
              />
              <span>{icone.icone} {icone.titulo}</span>
            </label>
          ))}
        </div>

        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar'}
          </button>
          <a href="/perfil" className="btn btn-secondary">Voltar ao perfil</a>
        </div>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        {guardado && !erro && <p className="form-mensagem">Preferências guardadas.</p>}
      </form>
    </section>
  )
}
