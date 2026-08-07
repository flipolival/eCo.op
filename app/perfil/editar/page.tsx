'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import { useLocale } from '@/lib/i18n'
import RecortarFoto from '@/components/RecortarFoto'

export default function EditarPerfilPage() {
  const [cooperativasSugeridas, setCooperativasSugeridas] = useState<string[]>([])

  useEffect(() => {
    fetch('/api/cooperativas').then((r) => r.json()).then((d) => setCooperativasSugeridas(d.nomes || [])).catch(() => {})
  }, [])
  const { t } = useLocale()
  const [userId, setUserId] = useState<string | null>(null)
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [tipo, setTipo] = useState('consumidor')
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [novaFoto, setNovaFoto] = useState<File | null>(null)
  const [previaFoto, setPreviaFoto] = useState<string | null>(null)
  const [ficheiroParaRecortar, setFicheiroParaRecortar] = useState<File | null>(null)
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [regiaoInicial, setRegiaoInicial] = useState<PontoMapa[] | null>(null)
  const [souCooperativa, setSouCooperativa] = useState(false)
  const [cooperativaNome, setCooperativaNome] = useState('')
  const [cooperativaNomeInicial, setCooperativaNomeInicial] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [aEliminar, setAEliminar] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [produtorId, setProdutorId] = useState<string | null>(null)
  const [novoTipoDowngrade, setNovoTipoDowngrade] = useState('consumidor')
  const [aDowngrade, setADowngrade] = useState(false)
  const [erroDowngrade, setErroDowngrade] = useState('')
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

      const { data: perfil } = await supabase
        .from('perfis')
        .select('*')
        .eq('user_id', userData.user.id)
        .maybeSingle()

      if (perfil) {
        setNomeExibicao(perfil.nome_exibicao)
        setLocalidade(perfil.localidade || '')
        setTipo(perfil.tipo)
        setFotoUrl(perfil.foto_url || null)
        setRegiaoInicial((perfil.regiao as PontoMapa[]) || null)
        if (perfil.cooperativa_nome) {
          setSouCooperativa(true)
          setCooperativaNome(perfil.cooperativa_nome)
          setCooperativaNomeInicial(perfil.cooperativa_nome)
        }

        if (perfil.tipo === 'produtor') {
          const { data: produtor } = await supabase
            .from('produtores')
            .select('id, regiao, foto_url')
            .eq('user_id', userData.user.id)
            .maybeSingle()
          if (produtor) {
            setProdutorId(produtor.id)
            setRegiaoInicial((produtor.regiao as PontoMapa[]) || null)
            if (produtor.foto_url) setFotoUrl(produtor.foto_url)
          }
        }
      }
      setLoading(false)
    }
    carregar()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setMensagem(null)
    setErro(null)

    const supabase = createClient()

    // Se foi escolhida uma foto nova, faz o upload e substitui o URL guardado
    // (novaFoto já vem recortada pelo RecortarFoto).
    let novoFotoUrl = fotoUrl
    if (novaFoto) {
      const nomeFicheiro = `${userId}/${Date.now()}.jpg`

      const { error: erroUploadFoto } = await supabase.storage
        .from('avatares')
        .upload(nomeFicheiro, novaFoto)

      if (erroUploadFoto) {
        setErro(t('edp.erroEnviarFoto') + erroUploadFoto.message)
        setAGuardar(false)
        return
      }

      const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
      novoFotoUrl = urlPublica.publicUrl
    }

    // upsert: cria o perfil se ainda não existir, ou atualiza se já existir
    const { error } = await supabase
      .from('perfis')
      .upsert({ user_id: userId, nome_exibicao: nomeExibicao, tipo, foto_url: novoFotoUrl, localidade: localidade.trim() || null, regiao: regiao.length >= 3 ? regiao : null }, { onConflict: 'user_id' })

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Ao passar a negócio, garante o início do período de teste de 60
    // dias — se a linha já existir (já era negócio antes), o erro de
    // duplicado é ignorado propositadamente.
    if (tipo === 'negocio') {
      await supabase.from('mensalidades').upsert({ user_id: userId, tipo: 'negocio' }, { onConflict: 'user_id', ignoreDuplicates: true })
    }

    // Se a cooperativa mudou (indicada, removida, ou o nome foi alterado),
    // atualiza-a através da rota dedicada, que trata da confirmação.
    const novoNomeCooperativa = souCooperativa ? cooperativaNome.trim() : null
    if ((novoNomeCooperativa || '') !== (cooperativaNomeInicial || '')) {
      await fetch('/api/definir-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, cooperativaNome: novoNomeCooperativa }),
      }).catch(() => {})

      if (novoNomeCooperativa) {
        fetch('/api/notificar-admin-cooperativa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nomePessoa: nomeExibicao, cooperativaNome: novoNomeCooperativa }),
        }).catch(() => {})
      }
    }

    // Se for produtor, mantém também o nome do negócio, a foto, e a região
    // de atuação sincronizados com a tabela de produtores (é o que aparece
    // nas páginas dos produtos).
    if (tipo === 'produtor') {
      await supabase
        .from('produtores')
        .update({
          nome_negocio: nomeExibicao,
          foto_url: novoFotoUrl,
          regiao: regiao.length >= 3 ? regiao : regiaoInicial,
        })
        .eq('user_id', userId)
    }

    setAGuardar(false)
    router.push('/perfil')
  }

  async function handleDowngrade() {
    if (!userId || !produtorId) return
    setErroDowngrade('')

    const supabase = createClient()

    const { count: produtosAtivos } = await supabase
      .from('produtos')
      .select('id', { count: 'exact', head: true })
      .eq('produtor_id', produtorId)
      .eq('ativo', true)

    const { count: encomendasPendentes } = await supabase
      .from('encomendas')
      .select('id', { count: 'exact', head: true })
      .eq('produtor_id', produtorId)
      .eq('estado', 'pendente')

    if ((produtosAtivos || 0) > 0 || (encomendasPendentes || 0) > 0) {
      const avisos = []
      if (produtosAtivos) avisos.push(`${produtosAtivos} produto(s) publicado(s)`)
      if (encomendasPendentes) avisos.push(`${encomendasPendentes} encomenda(s) por tratar`)
      const confirmar = window.confirm(
        `Tens ${avisos.join(' e ')}. Ao deixares de ser produtor, os teus produtos são desativados automaticamente e deixas de conseguir tratar encomendas pendentes. Queres mesmo continuar?`
      )
      if (!confirmar) return
    }

    setADowngrade(true)

    const { error: erroDesativar } = await supabase
      .from('produtos')
      .update({ ativo: false })
      .eq('produtor_id', produtorId)
      .eq('ativo', true)
    if (erroDesativar) {
      setErroDowngrade(erroDesativar.message)
      setADowngrade(false)
      return
    }

    const { error: erroTipo } = await supabase.from('perfis').update({ tipo: novoTipoDowngrade }).eq('user_id', userId)
    if (erroTipo) {
      setErroDowngrade(erroTipo.message)
      setADowngrade(false)
      return
    }

    if (novoTipoDowngrade === 'negocio') {
      await supabase.from('mensalidades').upsert({ user_id: userId, tipo: 'negocio' }, { onConflict: 'user_id', ignoreDuplicates: true })
    }

    setADowngrade(false)
    router.push('/perfil')
  }

  async function handleEliminarConta() {
    const confirmar = window.confirm(
      t('edp.confirmarEliminarConta')
    )
    if (!confirmar) return

    setAEliminar(true)
    setErro(null)
    const supabase = createClient()
    const { data: sessionData } = await supabase.auth.getSession()

    if (!sessionData.session) {
      setErro(t('edp.sessaoExpirada'))
      setAEliminar(false)
      return
    }

    const resposta = await fetch('/api/excluir-conta', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
    })
    const resultado = await resposta.json()

    if (!resposta.ok) {
      setErro(resultado.error || t('edp.erroEliminarConta'))
      setAEliminar(false)
      return
    }

    await supabase.auth.signOut()
    router.push('/')
  }

  function aoEscolherFoto(ficheiro: File | null) {
    if (ficheiro) setFicheiroParaRecortar(ficheiro)
  }

  function aoConfirmarRecorte(ficheiroFinal: File) {
    setNovaFoto(ficheiroFinal)
    setPreviaFoto(URL.createObjectURL(ficheiroFinal))
    setFicheiroParaRecortar(null)
  }

  if (loading) return <p>{t('edp.aCarregar')}</p>

  return (
    <section className="form-page">
      <h1>{t('edp.titulo')}</h1>
      <p>{t('edp.subtitulo')}</p>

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
            <img
              src={previaFoto || fotoUrl || ''}
              alt="Foto de perfil"
              style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
            />
          </div>
        )}
        <label>
          {t('edp.fotoPerfil')}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => aoEscolherFoto(e.target.files?.[0] || null)}
          />
        </label>
        <label>
          {t('edp.nomeUtilizador')}
          <input
            value={nomeExibicao}
            onChange={(e) => setNomeExibicao(e.target.value)}
            required
          />
        </label>
        <label>
          {t('edp.localidade')}
          <input
            value={localidade}
            onChange={(e) => setLocalidade(e.target.value)}
            placeholder="Ex: Braga, Sintra..."
          />
        </label>
        {tipo === 'produtor' ? (
          <>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
              {t('perfil.produtor')} · <a href="/produtor/dashboard">{t('tprod.irParaPainel')}</a>
            </p>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 200px' }}>
                {t('edp.deixarProdutor')}
                <select value={novoTipoDowngrade} onChange={(e) => setNovoTipoDowngrade(e.target.value)}>
                  <option value="consumidor">{t('reg.consumidorTipo')}</option>
                  <option value="negocio">{t('reg.negocioTipo')}</option>
                </select>
              </label>
              <button type="button" className="btn btn-secondary" onClick={handleDowngrade} disabled={aDowngrade}>
                {aDowngrade ? t('tprod.aProcessar') : t('edp.confirmarDeixarProdutor')}
              </button>
            </div>
            {erroDowngrade && <p className="form-mensagem form-mensagem--erro">{erroDowngrade}</p>}
          </>
        ) : (
          <>
            <label>
              {t('reg.tipoConta')}
              <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
                <option value="consumidor">{t('reg.consumidorTipo')}</option>
                <option value="negocio">{t('reg.negocioTipo')}</option>
              </select>
            </label>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              <a href="/perfil/tornar-produtor">{t('perfil.tornarProdutor')}</a>
            </p>
          </>
        )}
        <label>
          {tipo === 'produtor' ? t('prod.regiaoAtuacao') : t('edp.minhaRegiao')}
          <DesenharRegiaoMapa valorInicial={regiaoInicial} onChange={setRegiao} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexDirection: 'row' }}>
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
        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? t('edp.aGuardar') : t('edp.guardarAlteracoes')}
          </button>
          <a href="/perfil" className="btn btn-secondary">{t('edp.cancelar')}</a>
        </div>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>

      <div className="produtor-box" style={{ marginTop: '1.5rem' }}>
        <p>{t('edp.eliminarContaAviso')}</p>
        <button
          className="btn btn-secondary"
          style={{ borderColor: '#c1633b', color: '#c1633b' }}
          onClick={handleEliminarConta}
          disabled={aEliminar}
        >
          {aEliminar ? t('edp.aEliminar') : t('edp.eliminarConta')}
        </button>
      </div>
    </section>
  )
}
