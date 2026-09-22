'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import RecortarFoto from '@/components/RecortarFoto'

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
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [novaFoto, setNovaFoto] = useState<File | null>(null)
  const [previaFoto, setPreviaFoto] = useState<string | null>(null)
  const [ficheiroParaRecortar, setFicheiroParaRecortar] = useState<File | null>(null)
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
        .select('nome, descricao, localidade, email_publico, site, telefone, foto_url')
        .eq('id', params.id)
        .maybeSingle()

      if (cooperativa) {
        setNome(cooperativa.nome)
        setDescricao(cooperativa.descricao || '')
        setLocalidade(cooperativa.localidade || '')
        setEmailPublico(cooperativa.email_publico || '')
        setSite(cooperativa.site || '')
        setTelefone(cooperativa.telefone || '')
        setFotoUrl(cooperativa.foto_url || null)
      }

      setLoading(false)
    }
    carregar()
  }, [params.id])

  function aoEscolherFoto(ficheiro: File | null) {
    if (ficheiro) setFicheiroParaRecortar(ficheiro)
  }

  function aoConfirmarRecorte(ficheiroFinal: File) {
    setNovaFoto(ficheiroFinal)
    setPreviaFoto(URL.createObjectURL(ficheiroFinal))
    setFicheiroParaRecortar(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAGuardar(true)
    setErro('')
    setSucesso(false)

    const supabase = createClient()

    let novoFotoUrl = fotoUrl
    if (novaFoto) {
      const nomeFicheiro = `cooperativas/${params.id}/${Date.now()}.jpg`
      const { error: erroUploadFoto } = await supabase.storage.from('avatares').upload(nomeFicheiro, novaFoto)

      if (erroUploadFoto) {
        setErro(t('editcoop.erroEnviarFoto') + erroUploadFoto.message)
        setAGuardar(false)
        return
      }

      const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
      novoFotoUrl = urlPublica.publicUrl
    }

    const { error } = await supabase.rpc('atualizar_perfil_cooperativa', {
      p_cooperativa_id: params.id,
      p_descricao: descricao,
      p_localidade: localidade,
      p_email_publico: emailPublico,
      p_site: site,
      p_telefone: telefone,
      p_foto_url: novoFotoUrl,
    })

    if (error) {
      setErro(error.message)
    } else {
      setFotoUrl(novoFotoUrl)
      setNovaFoto(null)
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
        {ficheiroParaRecortar && (
          <RecortarFoto
            ficheiro={ficheiroParaRecortar}
            onConfirmar={aoConfirmarRecorte}
            onCancelar={() => setFicheiroParaRecortar(null)}
          />
        )}
        {!ficheiroParaRecortar && (previaFoto || fotoUrl) && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image */}
            <img
              src={previaFoto || fotoUrl || ''}
              alt={t('editcoop.foto')}
              style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
            />
          </div>
        )}
        <label>
          {t('editcoop.foto')}
          <input type="file" accept="image/*" onChange={(e) => aoEscolherFoto(e.target.files?.[0] || null)} />
        </label>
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
