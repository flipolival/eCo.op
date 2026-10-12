'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { Comunidade } from '@/lib/supabase'
import { obterComunidade, regenerarCodigoConvite, souAdminDaComunidade } from '@/lib/comunidades'
import { loginComRetorno } from '@/lib/proximo'
import BotaoConvite from '@/components/BotaoConvite'

export default function ConvidarParaComunidadePage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const [comunidade, setComunidade] = useState<Comunidade | null>(null)
  const [loading, setLoading] = useState(true)
  const [codigoCopiado, setCodigoCopiado] = useState(false)
  const [erro, setErro] = useState('')
  const [souAdmin, setSouAdmin] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = loginComRetorno()
        return
      }
      setComunidade(await obterComunidade(supabase, params.id))
      setSouAdmin(await souAdminDaComunidade(supabase, params.id, userData.user.id))
      setLoading(false)
    }
    carregar()
  }, [params.id])

  function copiarCodigo() {
    if (!comunidade) return
    navigator.clipboard.writeText(comunidade.codigo_convite).catch(() => {})
    setCodigoCopiado(true)
    setTimeout(() => setCodigoCopiado(false), 2000)
  }

  async function gerarNovoCodigo() {
    if (!comunidade) return
    if (!window.confirm(t('comu.confirmarNovoCodigo'))) return
    setErro('')
    const supabase = createClient()
    const resultado = await regenerarCodigoConvite(supabase, comunidade.id)
    if (resultado.codigo) setComunidade({ ...comunidade, codigo_convite: resultado.codigo })
    else setErro(resultado.erro || '')
  }

  if (loading) return <p>{t('comu.aCarregar')}</p>
  if (!comunidade) return <p>{t('comu.naoEncontrada')}</p>

  return (
    <section className="form-page">
      <p>
        <a href={`/comunidades/${comunidade.id}`}>← {comunidade.nome}</a>
      </p>
      <h1>{t('comu.convidarTitulo', { nome: comunidade.nome })}</h1>
      <p style={{ color: 'var(--texto-suave)' }}>{t('comu.convidarExplicacao')}</p>

      <p style={{ margin: '1rem 0 0.5rem', color: 'var(--texto-suave)' }}>
        {t('comu.codigoConvite')}: <strong style={{ letterSpacing: '0.05em', fontSize: '1.25rem' }}>{comunidade.codigo_convite}</strong>
      </p>

      <div className="botoes-acao-grupo">
        <button type="button" className="btn btn-secondary" onClick={copiarCodigo}>
          {codigoCopiado ? t('comu.copiado') : t('comu.copiarCodigo')}
        </button>
        <BotaoConvite
          caminho={`/comunidades/entrar?codigo=${encodeURIComponent(comunidade.codigo_convite)}`}
          nome={comunidade.nome}
          textoChave="convite.textoComunidade"
          mostrarCopiar={false}
        />
        {souAdmin && (
          <button type="button" className="btn btn-secondary" onClick={gerarNovoCodigo}>
            {t('comu.novoCodigo')}
          </button>
        )}
      </div>
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
    </section>
  )
}
