'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type CooperativaLista = {
  id: string
  nome: string
  descricao: string | null
  foto_url: string | null
}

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
export default function MinhasCooperativasPage() {
  const { t } = useLocale()
  const [cooperativas, setCooperativas] = useState<CooperativaLista[]>([])
  // Pedido de cooperativa ainda não confirmado por um administrador
  const [pendenteNome, setPendenteNome] = useState<string | null>(null)
  // O pedido pendente aguarda a própria cooperativa (via email) e não um administrador?
  const [aguardaCooperativa, setAguardaCooperativa] = useState(false)
  const [loading, setLoading] = useState(true)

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
        .select('cooperativa_nome, cooperativa_confirmada, cooperativa_id')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil?.cooperativa_confirmada && perfil.cooperativa_id) {
        const { data: coop } = await supabase
          .from('cooperativas')
          .select('id, nome, descricao, foto_url')
          .eq('id', perfil.cooperativa_id)
          .maybeSingle()

        setCooperativas([
          (coop as CooperativaLista | null) || {
            id: perfil.cooperativa_id,
            nome: perfil.cooperativa_nome || t('coop.rotulo'),
            descricao: null,
            foto_url: null,
          },
        ])
      } else if (perfil?.cooperativa_nome) {
        setPendenteNome(perfil.cooperativa_nome)
        const { data: pedido } = await supabase
          .from('cooperativa_pedidos')
          .select('id')
          .eq('user_id', userData.user.id)
          .eq('estado', 'pendente')
          .maybeSingle()
        setAguardaCooperativa(!!pedido)
      }

      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('coop.tituloLista')}</h1>

      {cooperativas.length === 0 && !pendenteNome && (
        <>
          <p>{t('coop.naoIndicaste')}</p>
          <a href="/perfil/editar" className="btn btn-primary">{t('coop.editarPerfil')}</a>
        </>
      )}

      {pendenteNome && (
        <div className="produtor-box">
          <p style={{ margin: 0 }}>
            {t('coop.membroDe')} <strong>{pendenteNome}</strong>
          </p>
          <p className="form-mensagem">{aguardaCooperativa ? t('mcoop.aguardaCooperativa') : t('coop.aguardaAdmin')}</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', margin: '1rem 0' }}>
        {cooperativas.map((c) => (
          <a
            key={c.id}
            href={`/cooperativas/${c.id}`}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textAlign: 'left', width: '100%' }}
          >
            {c.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={c.foto_url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '50%', flexShrink: 0 }} />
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
            <span>
              <strong>{c.nome}</strong>
              {c.descricao && <span style={{ display: 'block', fontSize: '0.9rem', fontWeight: 'normal' }}>{c.descricao}</span>}
            </span>
          </a>
        ))}
      </div>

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
