'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import { useLocale } from '@/lib/i18n'
import RecortarFoto from '@/components/RecortarFoto'


export default function RegistoConsumidorPage() {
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
  const [foto, setFoto] = useState<File | null>(null)
  const [previaFoto, setPreviaFoto] = useState<string | null>(null)
  const [ficheiroParaRecortar, setFicheiroParaRecortar] = useState<File | null>(null)
  const [tipo, setTipo] = useState<'consumidor' | 'negocio' | 'produtor'>('consumidor')
  const [nomeNegocio, setNomeNegocio] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [telefone, setTelefone] = useState('')
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMensagem(null)
    setErro(null)

    // 0. Valida o código de convite antes de mais nada — nesta fase de
    // testes, só é possível criar conta com um código válido e ainda
    // não usado.
    const respostaConvite = await fetch('/api/validar-convite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: codigoConvite }),
    })
    const dadosConvite = await respostaConvite.json()
    if (!dadosConvite.valido) {
      setErro(dadosConvite.motivo || t('reg.convitInvalido'))
      setLoading(false)
      return
    }

    const supabase = createClient()

    // 1. Cria a conta de autenticação. Os dados do perfil (nome, tipo,
    // região) vão como metadados — é a partir deles que um trigger na
    // base de dados cria a linha em "perfis" (ver
    // migration_trigger_criar_perfil.sql). Isto é necessário porque, com
    // a confirmação de email ativada, ainda não há sessão neste preciso
    // momento, e a RLS bloquearia um insert direto feito por aqui.
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nome_exibicao: nome,
          tipo,
          regiao: regiao.length >= 3 ? regiao : null,
          cooperativa_nome: souCooperativa ? cooperativaNome : null,
          telefone: telefone.trim() || null,
          ...(tipo === 'produtor'
            ? {
                nome,
                nome_negocio: nomeNegocio.trim() || null,
                localidade: localidade.trim() || null,
              }
            : {}),
        },
      },
    })

    if (authError || !authData.user) {
      setErro(authError?.message || 'Erro ao criar conta.')
      setLoading(false)
      return
    }

    // 1.5. Marca o código de convite como usado — já sabemos que a conta
    // foi criada com sucesso.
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
    // Só é possível já aqui se houver sessão ativa imediatamente (ou seja,
    // se a confirmação de email estiver desativada) — caso contrário, a
    // pessoa pode adicionar uma foto mais tarde a partir do seu perfil.
    if (foto && authData.session) {
      const nomeFicheiro = `${authData.user.id}/${Date.now()}.jpg`

      const { error: erroUploadFoto } = await supabase.storage
        .from('avatares')
        .upload(nomeFicheiro, foto)

      if (!erroUploadFoto) {
        const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
        await supabase.from('perfis').update({ foto_url: urlPublica.publicUrl }).eq('user_id', authData.user.id)
      }
    }

    // Se a confirmação por email estiver desativada, já há sessão iniciada
    if (authData.session) {
      router.push(tipo === 'produtor' ? '/produtor/dashboard' : '/forum')
      return
    }

    setMensagem('Conta criada com sucesso! Verifica o teu email para confirmar a conta, depois inicia sessão.')
    setLoading(false)
  }

  return (
    <section className="form-page">
      <h1>{t('reg.criarConta')}</h1>
      <p>{t('reg.subtitulo')}</p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          {t('reg.nomeMostrar')}
          <input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label>
          {t('reg.tipoConta')}
          <select value={tipo} onChange={(e) => setTipo(e.target.value as 'consumidor' | 'negocio' | 'produtor')}>
            <option value="consumidor">{t('reg.consumidorTipo')}</option>
            <option value="produtor">{t('reg.produtorTipo')}</option>
            <option value="negocio" disabled>{t('reg.negocioTipoBrevemente')}</option>
          </select>
        </label>
        {tipo === 'produtor' && (
          <label>
            {t('regp.nomeNegocio')}
            <input value={nomeNegocio} onChange={(e) => setNomeNegocio(e.target.value)} />
          </label>
        )}
        {(tipo === 'produtor' || tipo === 'negocio') && (
          <div className="produtor-box">
            <p style={{ margin: 0, fontWeight: 700 }}>{t('mens.titulo')}</p>
            <p style={{ margin: '0.3rem 0 0' }}>{t('mens.teste')}</p>
          </div>
        )}
        <label>
          {t('reg.email')}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          {t('regp.telefone')}
          <input value={telefone} onChange={(e) => setTelefone(e.target.value)} />
        </label>
        <label>
          {tipo === 'produtor' ? t('regp.regiaoAtuacao') : t('reg.zonaInteresse')}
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
          {t('reg.palavraPasse')}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </label>
        <label>
          {t('reg.fotoPerfil')}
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
          {loading ? t('reg.aCriarConta') : t('reg.criarConta')}
        </button>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
