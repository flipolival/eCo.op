'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import type { PontoMapa } from '@/lib/supabase'
import { loginComRetorno } from '@/lib/proximo'
import SelecionarPontoMapa from '@/components/SelecionarPontoMapa'
import { RAMOS_COOPERATIVA, type RamoCooperativa } from '@/lib/ramosCooperativa'
import RecortarFoto from '@/components/RecortarFoto'

export default function RegistarCooperativaPage() {
  const { t } = useLocale()
  const [loading, setLoading] = useState(true)
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [ponto, setPonto] = useState<PontoMapa | null>(null)
  const [descricao, setDescricao] = useState('')
  const [ramos, setRamos] = useState<RamoCooperativa[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [novaFoto, setNovaFoto] = useState<File | null>(null)
  const [previaFoto, setPreviaFoto] = useState<string | null>(null)
  const [ficheiroParaRecortar, setFicheiroParaRecortar] = useState<File | null>(null)
  const [declaro, setDeclaro] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)

  useEffect(() => {
    async function carregar() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        window.location.href = loginComRetorno()
        return
      }
      setUserId(userData.user.id)
      setLoading(false)
    }
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function alternarRamo(ramo: RamoCooperativa) {
    setRamos((atuais) => (atuais.includes(ramo) ? atuais.filter((r) => r !== ramo) : [...atuais, ramo]))
  }

  function aoEscolherFoto(ficheiro: File | null) {
    if (ficheiro) setFicheiroParaRecortar(ficheiro)
  }

  function aoConfirmarRecorte(ficheiroFinal: File) {
    setNovaFoto(ficheiroFinal)
    setPreviaFoto(URL.createObjectURL(ficheiroFinal))
    setFicheiroParaRecortar(null)
  }

  async function submeter(e: React.FormEvent) {
    e.preventDefault()
    setAEnviar(true)
    setErro('')
    try {
      // A cooperativa ainda não existe (só é criada quando um administrador
      // confirma), por isso o logo fica numa pasta do próprio utilizador.
      let fotoUrl: string | null = null
      if (novaFoto && userId) {
        const supabase = createClient()
        const nomeFicheiro = `cooperativas/registos/${userId}/${Date.now()}.jpg`
        const { error: erroUploadFoto } = await supabase.storage.from('avatares').upload(nomeFicheiro, novaFoto)
        if (erroUploadFoto) {
          setErro(t('editcoop.erroEnviarFoto') + erroUploadFoto.message)
          setAEnviar(false)
          return
        }
        fotoUrl = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro).data.publicUrl
      }

      const r = await fetch('/api/cooperativa/registar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, email, localidade, descricao, ponto, ramos, fotoUrl }),
      })
      const dados = await r.json()
      if (!r.ok) setErro(dados.error || t('mcoop.erroGenerico'))
      else setEnviado(true)
    } catch {
      setErro(t('mcoop.erroGenerico'))
    }
    setAEnviar(false)
  }

  if (loading) return <p>{t('coop.aCarregar')}</p>

  return (
    <section className="form-page">
      <p>
        <a href="/perfil/cooperativa">{t('mcoop.voltar')}</a>
      </p>
      <h1>{t('mcoop.botaoRegistar')}</h1>

      {enviado ? (
        <div className="produtor-box">
          <p style={{ marginTop: 0 }}>
            <strong>{t('mcoop.registoEnviado', { nome })}</strong>
          </p>
          <p>{t('mcoop.registoAguarda')}</p>
          <a href="/perfil/cooperativa" className="btn btn-secondary">
            {t('mcoop.voltar')}
          </a>
        </div>
      ) : (
        <form onSubmit={submeter} className="form">
          <p style={{ color: 'var(--texto-suave)' }}>{t('mcoop.registoIntro')}</p>
          {ficheiroParaRecortar && (
            <RecortarFoto
              ficheiro={ficheiroParaRecortar}
              onConfirmar={aoConfirmarRecorte}
              onCancelar={() => setFicheiroParaRecortar(null)}
            />
          )}
          {!ficheiroParaRecortar && previaFoto && (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo */}
              <img
                src={previaFoto}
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
            {t('coop.nomeCooperativa')}
            <input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder={t('coop.placeholderNome')} />
          </label>
          <label>
            {t('mcoop.emailCooperativa')}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            {t('mcoop.localidade')}
            <SelecionarPontoMapa
              valorInicial={ponto}
              onChange={setPonto}
              localidade={localidade}
              onLocalidadeChange={setLocalidade}
            />
          </label>
          <p style={{ color: 'var(--texto-suave)', margin: 0 }}>{t('mcoop.localidadeAjuda')}</p>
          <label>
            {t('mcoop.descricaoOpcional')}
            <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </label>
          <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>{t('mcoop.ramos')}</legend>
            <p style={{ color: 'var(--texto-suave)', margin: '0 0 0.5rem' }}>{t('mcoop.ramosAjuda')}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(14rem, 1fr))', gap: '0.4rem' }}>
              {RAMOS_COOPERATIVA.map((ramo) => (
                <label key={ramo} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input type="checkbox" checked={ramos.includes(ramo)} onChange={() => alternarRamo(ramo)} />
                  <span>{t(`ramo.${ramo}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
            <input type="checkbox" checked={declaro} onChange={(e) => setDeclaro(e.target.checked)} required style={{ marginTop: '0.3rem' }} />
            <span>{t('mcoop.declaro')}</span>
          </label>
          <button type="submit" className="btn btn-primary" disabled={aEnviar || !declaro || !localidade.trim() || ramos.length === 0}>
            {aEnviar ? t('mcoop.aEnviar') : t('mcoop.enviarRegisto')}
          </button>
          {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
        </form>
      )}
    </section>
  )
}
