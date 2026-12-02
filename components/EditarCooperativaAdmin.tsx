'use client'

import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { removerFicheirosPorUrl } from '@/lib/storageFicheiros'
import { useLocale } from '@/lib/i18n'
import { RAMOS_COOPERATIVA } from '@/lib/ramosCooperativa'
import { mensagemDeErro } from '@/lib/erros'
import { normalizarSite } from '@/lib/urlSite'

export type CooperativaEditavel = {
  id: string
  nome: string
  descricao: string | null
  localidade: string | null
  email_publico: string | null
  site: string | null
  telefone: string | null
  foto_url: string | null
  ramos: string[] | null
}

// Formulário de administrador para editar uma cooperativa, mostrado no
// próprio diretório. Grava através de /api/admin/editar-cooperativa.
export default function EditarCooperativaAdmin({
  cooperativa,
  onGuardado,
  onCancelar,
}: {
  cooperativa: CooperativaEditavel
  onGuardado: () => void
  onCancelar: () => void
}) {
  const { t } = useLocale()
  const [nome, setNome] = useState(cooperativa.nome)
  const [descricao, setDescricao] = useState(cooperativa.descricao || '')
  const [localidade, setLocalidade] = useState(cooperativa.localidade || '')
  const [emailPublico, setEmailPublico] = useState(cooperativa.email_publico || '')
  const [site, setSite] = useState(cooperativa.site || '')
  const [telefone, setTelefone] = useState(cooperativa.telefone || '')
  const [ramos, setRamos] = useState<string[]>(cooperativa.ramos || [])
  const [fotoUrl, setFotoUrl] = useState<string | null>(cooperativa.foto_url)
  const [novoLogo, setNovoLogo] = useState<File | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')

  const previa = useMemo(() => (novoLogo ? URL.createObjectURL(novoLogo) : fotoUrl), [novoLogo, fotoUrl])

  async function guardar() {
    setAGuardar(true)
    setErro('')
    // "www.x.pt" passa a "https://www.x.pt"; um valor sem forma de site é recusado antes de enviar o logo.
    const siteNormalizado = normalizarSite(site)
    if (!siteNormalizado.ok) {
      setErro(t('editcoop.erroSite'))
      setAGuardar(false)
      return
    }
    try {
      let urlFinal = fotoUrl
      if (novoLogo) {
        const supabase = createClient()
        const extensao = (novoLogo.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
        const caminho = `cooperativas/${cooperativa.id}/logo-${Date.now()}.${extensao}`
        const { error: erroUpload } = await supabase.storage.from('avatares').upload(caminho, novoLogo)
        if (erroUpload) {
          setErro(t('editcoop.erroEnviarFoto') + erroUpload.message)
          return
        }
        urlFinal = supabase.storage.from('avatares').getPublicUrl(caminho).data.publicUrl
      }

      const resposta = await fetch('/api/admin/editar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cooperativa.id,
          nome,
          descricao,
          localidade,
          email_publico: emailPublico,
          site: siteNormalizado.url ?? '',
          telefone,
          ramos,
          foto_url: urlFinal,
        }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        // O logo novo já foi enviado: não o deixar órfão.
        if (novoLogo) await removerFicheirosPorUrl(createClient(), [urlFinal])
        setErro(dados.error || 'Erro.')
        return
      }
      // O logo anterior deixa de ser usado.
      if (novoLogo) await removerFicheirosPorUrl(createClient(), [fotoUrl], [urlFinal])
      onGuardado()
    } catch (e) {
      setErro(mensagemDeErro(e, 'Erro.'))
    } finally {
      setAGuardar(false)
    }
  }

  return (
    <div className="form" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', margin: '0.5rem 0 1rem' }}>
      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      <label>
        {t('admincoop.logo')}
        {previa && (
          // eslint-disable-next-line @next/next/no-img-element -- remote logo, host not configured for next/image
          <img
            src={previa}
            alt={nome}
            style={{ display: 'block', width: 64, height: 64, objectFit: 'contain', background: '#fff', borderRadius: 8, margin: '0.25rem 0' }}
          />
        )}
        <input type="file" accept="image/*" onChange={(e) => setNovoLogo(e.target.files?.[0] || null)} />
      </label>
      {previa && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => {
            setNovoLogo(null)
            setFotoUrl(null)
          }}
        >
          {t('admincoop.removerLogo')}
        </button>
      )}
      <label>
        {t('admincoop.nome')}
        <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <label>
        {t('editcoop.descricao')}
        <textarea rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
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
        <input type="text" inputMode="url" autoCapitalize="none" value={site} placeholder="https://..." onChange={(e) => setSite(e.target.value)} />
      </label>
      <label>
        {t('editcoop.telefone')}
        <input type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
      </label>
      <fieldset style={{ border: 'none', padding: 0, display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
        {RAMOS_COOPERATIVA.map((r) => (
          <label key={r} style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={ramos.includes(r)}
              onChange={(e) => setRamos(e.target.checked ? [...ramos, r] : ramos.filter((x) => x !== r))}
            />
            {t(`ramo.${r}`)}
          </label>
        ))}
      </fieldset>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="button" className="btn btn-primary" onClick={guardar} disabled={aGuardar}>
          {aGuardar ? t('editcoop.aGuardar') : t('editcoop.guardar')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancelar} disabled={aGuardar}>
          {t('admincoop.cancelar')}
        </button>
      </div>
    </div>
  )
}
