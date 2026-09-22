'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import { useLocale } from '@/lib/i18n'
import RecortarFoto from '@/components/RecortarFoto'


export default function RegistoProdutorPage() {
  const [cooperativasSugeridas, setCooperativasSugeridas] = useState<string[]>([])

  useEffect(() => {
    fetch('/api/cooperativas').then((r) => r.json()).then((d) => setCooperativasSugeridas(d.nomes || [])).catch(() => {})
  }, [])
  const { t } = useLocale()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [codigoConvite, setCodigoConvite] = useState('')
  const [souCooperativa, setSouCooperativa] = useState(false)
  const [cooperativaNome, setCooperativaNome] = useState('')
  const [nomeNegocio, setNomeNegocio] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [telefone, setTelefone] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [previaFoto, setPreviaFoto] = useState<string | null>(null)
  const [ficheiroParaRecortar, setFicheiroParaRecortar] = useState<File | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMensagem(null)

    // 0. Valida o código de convite antes de mais nada.
    const respostaConvite = await fetch('/api/validar-convite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: codigoConvite }),
    })
    const dadosConvite = await respostaConvite.json()
    if (!dadosConvite.valido) {
      setMensagem(dadosConvite.motivo || t('reg.convitInvalido'))
      setLoading(false)
      return
    }

    const supabase = createClient()

    // 1. Cria a conta de autenticação. Os dados de produtor e do perfil
    // vão como metadados — um trigger na base de dados usa-os para criar
    // as linhas em "produtores" e "perfis" (ver
    // migration_trigger_criar_perfil.sql). É necessário fazer assim
    // porque, com a confirmação de email ativada, ainda não há sessão
    // neste momento, e um insert direto por aqui seria bloqueado pela RLS.
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          tipo: 'produtor',
          nome,
          nome_negocio: nomeNegocio,
          nome_exibicao: nomeNegocio || nome,
          localidade,
          regiao: regiao.length >= 3 ? regiao : null,
          cooperativa_nome: souCooperativa ? cooperativaNome : null,
          telefone,
        },
      },
    })

    if (authError || !authData.user) {
      setMensagem(authError?.message || 'Erro ao criar conta.')
      setLoading(false)
      return
    }

    // 1.5. Marca o código de convite como usado.
    fetch('/api/usar-convite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: codigoConvite, userId: authData.user.id }),
    }).catch(() => {})

    if (souCooperativa && cooperativaNome.trim()) {
      fetch('/api/notificar-admin-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nomePessoa: nome, cooperativaNome: cooperativaNome.trim() }),
      }).catch(() => {})
    }

    // 2. Se foi escolhida uma foto, faz o upload para o bucket "avatares".
    // Só é possível já aqui se houver sessão ativa imediatamente — caso
    // contrário, a pessoa pode adicionar uma foto mais tarde a partir do
    // painel de produtor, depois de confirmar o email.
    if (foto && authData.session) {
      const nomeFicheiro = `${authData.user.id}/${Date.now()}.jpg`

      const { error: erroUploadFoto } = await supabase.storage
        .from('avatares')
        .upload(nomeFicheiro, foto)

      if (!erroUploadFoto) {
        const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
        await supabase.from('produtores').update({ foto_url: urlPublica.publicUrl }).eq('user_id', authData.user.id)
        await supabase.from('perfis').update({ foto_url: urlPublica.publicUrl }).eq('user_id', authData.user.id)
      }
    }

    setMensagem(
      'Conta criada com sucesso! Já estás visível na plataforma. Vais receber um email de confirmação.'
    )
    setLoading(false)
  }

  return (
    <section className="form-page">
      <h1>{t('regp.titulo')}</h1>
      <p>
        {t('regp.subtitulo')}
      </p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('regp.nome')}
          <input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label>
          {t('regp.nomeNegocio')}
          <input value={nomeNegocio} onChange={(e) => setNomeNegocio(e.target.value)} />
        </label>
        <label>
          {t('regp.regiaoAtuacao')}
          <DesenharRegiaoMapa onChange={setRegiao} localidade={localidade} onLocalidadeChange={setLocalidade} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexDirection: 'row', fontWeight: 'normal' }}>
          <input type="checkbox" checked={souCooperativa} onChange={(e) => setSouCooperativa(e.target.checked)} style={{ width: 'auto' }} />
          {t('coop.souMembro')}
        </label>
        {souCooperativa && (
          <label>
            {t('coop.nomeCooperativa')}
            <input
              type="text"
              value={cooperativaNome}
              onChange={(e) => setCooperativaNome(e.target.value)}
              placeholder={t('coop.placeholderNome')}
              required
              list="lista-cooperativas"
            />
            <datalist id="lista-cooperativas">
              {cooperativasSugeridas.map((nome) => (
                <option key={nome} value={nome} />
              ))}
            </datalist>
          </label>
        )}
        <label>
          {t('regp.telefone')}
          <input value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </label>
        <div className="produtor-box">
          <p style={{ margin: 0, fontWeight: 700 }}>{t('mens.titulo')}</p>
          <p style={{ margin: '0.3rem 0 0' }}>{t('mens.teste')}</p>
        </div>
        <label>
          {t('regp.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          {t('reg.codigoConvite')}
          <input
            type="text"
            value={codigoConvite}
            onChange={(e) => setCodigoConvite(e.target.value)}
            placeholder={t('reg.placeholderConvite')}
            required
            style={{ textTransform: 'uppercase' }}
          />
        </label>
        <label>
          {t('regp.palavraPasse')}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </label>
        <label>
          {t('regp.fotoPerfil')}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => e.target.files?.[0] && setFicheiroParaRecortar(e.target.files[0])}
          />
        </label>
        {ficheiroParaRecortar && (
          <RecortarFoto
            ficheiro={ficheiroParaRecortar}
            onConfirmar={(f) => { setFoto(f); setPreviaFoto(URL.createObjectURL(f)); setFicheiroParaRecortar(null) }}
            onCancelar={() => setFicheiroParaRecortar(null)}
          />
        )}
        {!ficheiroParaRecortar && previaFoto && (
          // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
          <img src={previaFoto} alt="" style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }} />
        )}

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? t('regp.aCriarConta') : t('regp.criarContaProdutor')}
        </button>

        {mensagem && <p className="form-mensagem">{mensagem}</p>}
      </form>
    </section>
  )
}
