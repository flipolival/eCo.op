'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

export default function EditarCooperativaPage() {
  const { t } = useLocale()
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [podeEditar, setPodeEditar] = useState<boolean | null>(null)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [emailPublico, setEmailPublico] = useState('')
  const [site, setSite] = useState('')
  const [telefone, setTelefone] = useState('')
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState(false)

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
        .select('cooperativa_id, cooperativa_confirmada')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      const ehMembro = !!(perfil?.cooperativa_confirmada && perfil.cooperativa_id === params.id)
      setPodeEditar(ehMembro)

      const { data: cooperativa } = await supabase
        .from('cooperativas')
        .select('nome, descricao, localidade, email_publico, site, telefone')
        .eq('id', params.id)
        .maybeSingle()

      if (cooperativa) {
        setNome(cooperativa.nome)
        setDescricao(cooperativa.descricao || '')
        setLocalidade(cooperativa.localidade || '')
        setEmailPublico(cooperativa.email_publico || '')
        setSite(cooperativa.site || '')
        setTelefone(cooperativa.telefone || '')
      }

      setLoading(false)
    }
    carregar()
  }, [params.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAGuardar(true)
    setErro('')
    setSucesso(false)

    const supabase = createClient()
    const { error } = await supabase.rpc('atualizar_perfil_cooperativa', {
      p_cooperativa_id: params.id,
      p_descricao: descricao,
      p_localidade: localidade,
      p_email_publico: emailPublico,
      p_site: site,
      p_telefone: telefone,
    })

    if (error) {
      setErro(error.message)
    } else {
      setSucesso(true)
    }
    setAGuardar(false)
  }

  if (loading) return <p>{t('perfil.aCarregar')}</p>
  if (!podeEditar) return <p>{t('editcoop.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('editcoop.titulo')}{nome ? ` — ${nome}` : ''}</h1>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      {sucesso && <p className="form-mensagem">{t('editcoop.guardado')}</p>}

      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('editcoop.descricao')}
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={4} />
        </label>
        <label>
          {t('editcoop.localidade')}
          <input type="text" value={localidade} onChange={(e) => setLocalidade(e.target.value)} />
        </label>
        <label>
          {t('editcoop.email')}
          <input type="email" value={emailPublico} onChange={(e) => setEmailPublico(e.target.value)} />
        </label>
        <label>
          {t('editcoop.site')}
          <input type="url" value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://..." />
        </label>
        <label>
          {t('editcoop.telefone')}
          <input type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={aGuardar}>
          {aGuardar ? t('editcoop.aGuardar') : t('editcoop.guardar')}
        </button>
      </form>

      <a href={`/cooperativas/${params.id}`} className="btn btn-secondary" style={{ marginTop: '1rem' }}>
        {t('editcoop.verPerfil')}
      </a>
    </section>
  )
}
