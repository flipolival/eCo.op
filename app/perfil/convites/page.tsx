'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type Convite = {
  id: string
  codigo: string
  usado_por: string | null
  usado_em: string | null
  criado_em: string
  perfilUsadoPor?: { nome_exibicao: string } | null
}

function gerarCodigo(): string {
  const carateres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem letras/números ambíguos (0/O, 1/I)
  let codigo = ''
  for (let i = 0; i < 8; i++) {
    codigo += carateres[Math.floor(Math.random() * carateres.length)]
  }
  return codigo
}

export default function ConvitesPage() {
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [convites, setConvites] = useState<Convite[]>([])
  const [loading, setLoading] = useState(true)
  const [aGerar, setAGerar] = useState(false)
  const [erro, setErro] = useState('')
  const [codigoCopiado, setCodigoCopiado] = useState<string | null>(null)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setUserId(userData.user.id)

    const { data } = await supabase
      .from('convites')
      .select('*')
      .eq('criado_por', userData.user.id)
      .order('criado_em', { ascending: false })

    let lista = (data as Convite[]) || []
    const idsUsados = [...new Set(lista.map((c) => c.usado_por).filter(Boolean))] as string[]
    if (idsUsados.length > 0) {
      const { data: perfis } = await supabase.from('perfis').select('user_id, nome_exibicao').in('user_id', idsUsados)
      const mapa = new Map((perfis || []).map((p: any) => [p.user_id, p]))
      lista = lista.map((c) => ({ ...c, perfilUsadoPor: c.usado_por ? mapa.get(c.usado_por) : null }))
    }

    setConvites(lista)
    setLoading(false)
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function gerarNovoConvite() {
    if (!userId) return
    setAGerar(true)
    setErro('')

    const supabase = createClient()
    // Tenta até conseguir um código sem colisão (extremamente raro, mas seguro).
    for (let tentativa = 0; tentativa < 5; tentativa++) {
      const codigo = gerarCodigo()
      const { error } = await supabase.from('convites').insert({ codigo, criado_por: userId })
      if (!error) {
        await carregar()
        setAGerar(false)
        return
      }
    }
    setErro('Não foi possível gerar um código. Tenta outra vez.')
    setAGerar(false)
  }

  function copiarCodigo(codigo: string) {
    navigator.clipboard.writeText(codigo).catch(() => {})
    setCodigoCopiado(codigo)
    setTimeout(() => setCodigoCopiado(null), 2000)
  }

  if (loading) return <p>{t('conv.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('conv.titulo')}</h1>
      <p>{t('conv.subtitulo')}</p>

      <button type="button" className="btn btn-primary" onClick={gerarNovoConvite} disabled={aGerar}>
        {aGerar ? t('conv.aGerar') : t('conv.gerarNovo')}
      </button>
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <h2 style={{ marginTop: '1.5rem' }}>{t('conv.osTeusCodigos')}</h2>

      {convites.length === 0 && <p className="empty-state">{t('conv.aindaNaoGeraste')}</p>}

      <ul className="forum-lista-respostas">
        {convites.map((c) => (
          <li key={c.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong style={{ fontSize: '1.1rem', letterSpacing: '0.05em' }}>{c.codigo}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {c.usado_por
                    ? `${t('conv.usadoPor')}: ${c.perfilUsadoPor?.nome_exibicao || '—'}`
                    : t('conv.disponivel')}
                </p>
              </div>
              {!c.usado_por && (
                <button type="button" className="btn btn-secondary" onClick={() => copiarCodigo(c.codigo)}>
                  {codigoCopiado === c.codigo ? t('conv.copiado') : t('conv.copiar')}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <a href="/perfil" className="btn btn-secondary" style={{ marginTop: '1rem' }}>{t('conv.voltarPerfil')}</a>
    </section>
  )
}
