'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { obterSaldoAtual, obterDiasSemUso } from '@/lib/boletos'
import CestoBoletos from '@/components/CestoBoletos'

export default function PerfilPage() {
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [tipo, setTipo] = useState('consumidor')
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [cestoBoletos, setCestoBoletos] = useState<number | null>(null)
  const [diasSemUso, setDiasSemUso] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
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

      setUserId(userData.user.id)

      const cesto = await obterSaldoAtual(userData.user.id)
      setCestoBoletos(cesto)

      const d = await obterDiasSemUso(userData.user.id)
      setDiasSemUso(d)

      const { data: perfil } = await supabase
        .from('perfis')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil) {
        setNomeExibicao(perfil.nome_exibicao)
        setTipo(perfil.tipo)
        setFotoUrl(perfil.foto_url || null)
      }

      if (perfil?.tipo === 'produtor') {
        const { data: produtor } = await supabase
          .from('produtores')
          .select('id')
          .eq('user_id', userData.user.id)
          .maybeSingle()
        if (produtor) setProdutorId(produtor.id)
      }

      setLoading(false)
    }
    carregar()
  }, [])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) return <p>A carregar...</p>

  return (
    <section className="form-page" style={{ textAlign: 'center' }}>
      <h1>O meu perfil</h1>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.25rem', margin: '1.5rem 0' }}>
        {fotoUrl ? (
          <img
            src={fotoUrl}
            alt="Foto de perfil"
            style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
          />
        ) : (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: '50%',
              background: 'var(--creme-escuro)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
            }}
          >
            {nomeExibicao ? nomeExibicao[0].toUpperCase() : '?'}
          </div>
        )}
        <div style={{ textAlign: 'left' }}>
          <p style={{ fontSize: '1.3rem', fontWeight: 700, margin: 0 }}>{nomeExibicao}</p>
          <p style={{ margin: 0, opacity: 0.7 }}>{tipo === 'produtor' ? 'Produtor' : 'Consumidor'}</p>
        </div>
      </div>

      <a href="/perfil/editar" className="btn btn-primary">Editar perfil</a>

      {tipo === 'negocio' && (
        <a href="/negocio/preferencias" className="btn btn-secondary" style={{ marginLeft: '0.5rem' }}>
          Preferências de encomenda
        </a>
      )}

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <a href="/perfil/comentarios" className="btn btn-secondary" style={{ marginLeft: '0.5rem' }}>
        Comentários
      </a>

      <a href="/perfil/notificacoes-preferencias" className="btn btn-secondary" style={{ marginLeft: '0.5rem' }}>
        Preferências de notificações
      </a>

      <a href="/perfil/seccoes" className="btn btn-secondary" style={{ marginLeft: '0.5rem' }}>
        Secções visíveis
      </a>

      <div className="produtor-box" style={{ textAlign: 'center' }}>
        <p style={{ margin: 0, color: 'var(--texto-suave)' }}>Cesto de Boletos</p>
        <p style={{ margin: 0, fontSize: '2rem', fontWeight: 700, color: 'var(--terra)' }}>
          {cestoBoletos !== null ? cestoBoletos.toFixed(2) : '...'} boletos
        </p>
        <a href="/banco-boletos/carteira" style={{ fontSize: '0.85rem' }}>Ver histórico de transações</a>
        <CestoBoletos diasSemUso={diasSemUso} />
      </div>

      <div className="produtor-box" style={{ textAlign: 'center' }}>
        <p>Queres entrar com outra conta?</p>
        <button className="btn btn-secondary" onClick={handleLogout}>
          Mudar de conta / Sair
        </button>
      </div>
    </section>
  )
}
