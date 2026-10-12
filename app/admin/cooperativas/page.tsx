'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import { agruparPossiveisDuplicadas } from '@/lib/nomeCooperativa'
import { RAMOS_COOPERATIVA } from '@/lib/ramosCooperativa'

type Pendente = { user_id: string; nome_exibicao: string; tipo: string; cooperativa_nome: string }
type Interessado = { email: string; criado_em: string }
type Cooperativa = {
  id: string
  nome: string
  estado: string
  stripe_subscription_id: string | null
  email_faturacao: string | null
  descricao: string | null
  localidade: string | null
  email_publico: string | null
  site: string | null
  telefone: string | null
  foto_url: string | null
  ramos: string[] | null
}
type FormCooperativa = {
  nome: string
  descricao: string
  localidade: string
  email_publico: string
  site: string
  telefone: string
  ramos: string[]
  foto_url: string | null
}
type ResultadoLogo = { id: string; nome: string; estado: string; fonte?: string }

export default function AdminCooperativasPage() {
  const { t } = useLocale()
  const [adminUserId, setAdminUserId] = useState<string | null>(null)
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null)
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [cooperativas, setCooperativas] = useState<Cooperativa[]>([])
  const [emailsPorCooperativa, setEmailsPorCooperativa] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [aProcessar, setAProcessar] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [interessados, setInteressados] = useState<Interessado[]>([])
  const [mensagemNegocio, setMensagemNegocio] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const inputFicheiroRef = useRef<HTMLInputElement>(null)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [form, setForm] = useState<FormCooperativa | null>(null)
  const [novoLogo, setNovoLogo] = useState<File | null>(null)
  const [aGuardarEdicao, setAGuardarEdicao] = useState(false)
  const [aRecolherLogos, setARecolherLogos] = useState(false)
  const [substituirLogos, setSubstituirLogos] = useState(false)
  const [resultadosLogos, setResultadosLogos] = useState<ResultadoLogo[] | null>(null)

  async function carregar() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      window.location.href = '/login'
      return
    }
    setAdminUserId(userData.user.id)

    const resposta = await fetch(`/api/admin/listar-cooperativas-pendentes?adminUserId=${userData.user.id}`)
    if (!resposta.ok) {
      setEhAdmin(false)
      setLoading(false)
      return
    }
    const dados = await resposta.json()
    setEhAdmin(true)
    setPendentes(dados.pendentes || [])

    const { data: coops } = await supabase
      .from('cooperativas')
      .select('id, nome, estado, stripe_subscription_id, email_faturacao, descricao, localidade, email_publico, site, telefone, foto_url, ramos')
      .order('nome')
    setCooperativas(coops || [])

    const respostaInteressados = await fetch(`/api/admin/listar-interessados-negocio?adminUserId=${userData.user.id}`)
    if (respostaInteressados.ok) {
      const dadosInteressados = await respostaInteressados.json()
      setInteressados(dadosInteressados.interessados || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
     
  }, [])

  // Grupos de cooperativas com o mesmo nome ou nomes muito parecidos
  // (maiúsculas, acentos, apóstrofos, "Cooperativa Integral" a mais, etc.).
  const gruposDuplicados = agruparPossiveisDuplicadas(cooperativas)

  async function fundir(manter: Cooperativa, remover: Cooperativa) {
    if (!window.confirm(t('admincoop.confirmarFundir', { remover: remover.nome, manter: manter.nome }))) return
    setAProcessar(`fundir|${remover.id}`)
    setErro('')
    try {
      const resposta = await fetch('/api/admin/fundir-cooperativas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manterId: manter.id, removerId: remover.id }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) setErro(dados.error || 'Erro.')
      else await carregar()
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  function iniciarEdicao(c: Cooperativa) {
    setEditandoId(c.id)
    setNovoLogo(null)
    setErro('')
    setForm({
      nome: c.nome,
      descricao: c.descricao || '',
      localidade: c.localidade || '',
      email_publico: c.email_publico || '',
      site: c.site || '',
      telefone: c.telefone || '',
      ramos: c.ramos || [],
      foto_url: c.foto_url,
    })
  }

  function cancelarEdicao() {
    setEditandoId(null)
    setForm(null)
    setNovoLogo(null)
  }

  async function guardarEdicao() {
    if (!editandoId || !form) return
    setAGuardarEdicao(true)
    setErro('')
    try {
      let fotoUrl = form.foto_url
      if (novoLogo) {
        const supabase = createClient()
        const extensao = (novoLogo.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
        const caminho = `cooperativas/${editandoId}/logo-${Date.now()}.${extensao || 'png'}`
        const { error: erroUpload } = await supabase.storage.from('avatares').upload(caminho, novoLogo)
        if (erroUpload) {
          setErro(t('editcoop.erroEnviarFoto') + erroUpload.message)
          return
        }
        fotoUrl = supabase.storage.from('avatares').getPublicUrl(caminho).data.publicUrl
      }
      const resposta = await fetch('/api/admin/editar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editandoId, ...form, foto_url: fotoUrl }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
        return
      }
      cancelarEdicao()
      await carregar()
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAGuardarEdicao(false)
    }
  }

  async function eliminar(c: Cooperativa) {
    const { count } = await createClient().from('cooperativa_membros').select('user_id', { count: 'exact', head: true }).eq('cooperativa_id', c.id)
    if (!window.confirm(t('admincoop.confirmarEliminar', { nome: c.nome, n: count ?? 0 }))) return
    setAProcessar(`eliminar|${c.id}`)
    setErro('')
    try {
      const resposta = await fetch('/api/admin/eliminar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) setErro(dados.error || 'Erro.')
      else await carregar()
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  async function recolherLogos() {
    if (substituirLogos && !window.confirm(t('admincoop.confirmarSubstituirLogos'))) return
    setARecolherLogos(true)
    setErro('')
    setResultadosLogos(null)
    try {
      const resposta = await fetch('/api/admin/recolher-logos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ substituir: substituirLogos }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) setErro(dados.error || 'Erro.')
      else {
        setResultadosLogos(dados.resultados || [])
        await carregar()
      }
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setARecolherLogos(false)
    }
  }

  async function processar(targetUserId: string, acao: 'confirmar' | 'rejeitar', cooperativaNome: string) {
    if (!adminUserId) return
    setAProcessar(`${targetUserId}|${cooperativaNome}`)
    setErro('')
    try {
      const resposta = await fetch('/api/admin/confirmar-cooperativa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUserId, targetUserId, acao, cooperativaNome }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
      } else {
        await carregar()
      }
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  async function iniciarCobranca(cooperativaId: string) {
    if (!adminUserId) return
    const emailFaturacao = (emailsPorCooperativa[cooperativaId] || '').trim()
    if (!emailFaturacao) {
      setErro('Indica o email de faturação.')
      return
    }
    setAProcessar(cooperativaId)
    setErro('')
    try {
      const resposta = await fetch('/api/mensalidade/cooperativa-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUserId, cooperativaId, emailFaturacao }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || 'Erro.')
      } else if (dados.url) {
        window.location.assign(dados.url)
      }
    } catch (e: any) {
      setErro(e?.message || 'Erro.')
    } finally {
      setAProcessar(null)
    }
  }

  function exportarCsvInteressados() {
    const linhas = ['email,criado_em']
    for (const i of interessados) {
      const emailEscapado = i.email.includes(',') ? `"${i.email}"` : i.email
      linhas.push(`${emailEscapado},${i.criado_em}`)
    }
    const csv = linhas.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `interessados-negocio-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function extrairEmailsDoCsv(texto: string): string[] {
    const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    const emails: string[] = []
    for (let idx = 0; idx < linhas.length; idx++) {
      const linha = linhas[idx]
      const primeiraColuna = linha.split(',')[0].replace(/^"|"$/g, '').trim()
      if (idx === 0 && primeiraColuna.toLowerCase() === 'email') continue
      if (primeiraColuna) emails.push(primeiraColuna)
    }
    return emails
  }

  async function importarFicheiroInteressados(ficheiro: File) {
    if (!adminUserId) return
    setErro('')
    setMensagemNegocio('')
    setAImportar(true)
    try {
      const texto = await ficheiro.text()
      const emails = extrairEmailsDoCsv(texto)
      if (emails.length === 0) {
        setErro(t('adminneg.csvVazio'))
        return
      }
      const resposta = await fetch('/api/admin/importar-interessados-negocio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminUserId, emails }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(dados.error || t('adminneg.erroGenerico'))
      } else {
        setMensagemNegocio(t('adminneg.importSucesso').replace('{n}', String(dados.importados)))
        await carregar()
      }
    } catch (e: any) {
      setErro(e?.message || t('adminneg.erroGenerico'))
    } finally {
      setAImportar(false)
      if (inputFicheiroRef.current) inputFicheiroRef.current.value = ''
    }
  }

  function textoEstado(estado: string) {
    if (estado === 'ativa') return t('admincoop.estadoAtiva')
    if (estado === 'atrasada') return t('admincoop.estadoAtrasada')
    if (estado === 'cancelada') return t('admincoop.estadoCancelada')
    return t('admincoop.estadoTeste')
  }

  function nomeTipo(tipo: string) {
    if (tipo === 'produtor') return t('admincoop.produtor')
    if (tipo === 'negocio') return t('admincoop.negocio')
    return t('admincoop.consumidor')
  }

  if (loading) return <p>{t('admincoop.aCarregar')}</p>
  if (ehAdmin === false) return <p>{t('admincoop.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('admincoop.titulo')}</h1>
      <p>{t('admincoop.subtitulo')}</p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}

      {pendentes.length === 0 && <p className="empty-state">{t('admincoop.semPendentes')}</p>}

      <ul className="forum-lista-respostas">
        {pendentes.map((p) => (
          <li key={`${p.user_id}|${p.cooperativa_nome}`} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{p.nome_exibicao}</strong> ({nomeTipo(p.tipo)})
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                  {p.cooperativa_nome}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => processar(p.user_id, 'confirmar', p.cooperativa_nome)}
                  disabled={aProcessar === `${p.user_id}|${p.cooperativa_nome}`}
                >
                  {aProcessar === `${p.user_id}|${p.cooperativa_nome}` ? t('admincoop.aProcessar') : t('admincoop.confirmar')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ color: '#614051', borderColor: 'var(--cor-logo)' }}
                  onClick={() => processar(p.user_id, 'rejeitar', p.cooperativa_nome)}
                  disabled={aProcessar === `${p.user_id}|${p.cooperativa_nome}`}
                >
                  {t('admincoop.rejeitar')}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {gruposDuplicados.length > 0 && (
        <>
          <h2 style={{ marginTop: '2rem' }}>{t('admincoop.duplicadasTitulo')}</h2>
          <p>{t('admincoop.duplicadasSubtitulo')}</p>
          <ul className="forum-lista-respostas">
            {gruposDuplicados.map((grupo) => (
              <li key={grupo.cooperativas[0].id} className="forum-resposta">
                {!grupo.exato && (
                  <p style={{ margin: '0 0 0.25rem', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>{t('admincoop.nomesParecidos')}</p>
                )}
                {grupo.cooperativas.map((manter) => (
                  <div key={manter.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', margin: '0.25rem 0' }}>
                    <span>
                      <strong>{manter.nome}</strong>
                      {manter.stripe_subscription_id && <span style={{ marginLeft: '0.5rem', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>({t('admincoop.temStripe')})</span>}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={aProcessar !== null}
                      onClick={async () => {
                        for (const outra of grupo.cooperativas.filter((c) => c.id !== manter.id)) await fundir(manter, outra)
                      }}
                    >
                      {t('admincoop.manterEsta')}
                    </button>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 style={{ marginTop: '2rem' }}>{t('admincoop.registadasTitulo')}</h2>
      <p>{t('admincoop.registadasSubtitulo')}</p>

      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', margin: '0.5rem 0 1rem' }}>
        <button type="button" className="btn btn-primary" onClick={recolherLogos} disabled={aRecolherLogos}>
          {aRecolherLogos ? t('admincoop.aRecolherLogos') : t('admincoop.recolherLogos')}
        </button>
        <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.9rem' }}>
          <input type="checkbox" checked={substituirLogos} onChange={(e) => setSubstituirLogos(e.target.checked)} />
          {t('admincoop.substituirLogos')}
        </label>
      </div>

      {resultadosLogos && (
        <ul style={{ fontSize: '0.85rem', margin: '0 0 1rem', paddingLeft: '1.2rem' }}>
          {resultadosLogos.map((r) => (
            <li key={r.id}>
              <strong>{r.nome}</strong>: {t(`admincoop.logo.${r.estado}`)}
              {r.estado === 'erro' && r.fonte ? ` (${r.fonte})` : ''}
            </li>
          ))}
        </ul>
      )}

      <ul className="forum-lista-respostas">
        {cooperativas.map((c) => (
          <li key={c.id} className="forum-resposta">
            {editandoId === c.id && form ? (
              <div className="form" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label>
                  {t('admincoop.logo')}
                  {(novoLogo || form.foto_url) && (
                    // eslint-disable-next-line @next/next/no-img-element -- remote logo, host not configured for next/image
                    <img
                      src={novoLogo ? URL.createObjectURL(novoLogo) : form.foto_url || ''}
                      alt={form.nome}
                      style={{ display: 'block', width: 64, height: 64, objectFit: 'contain', background: '#fff', borderRadius: 8, margin: '0.25rem 0' }}
                    />
                  )}
                  <input type="file" accept="image/*" onChange={(e) => setNovoLogo(e.target.files?.[0] || null)} />
                </label>
                {(form.foto_url || novoLogo) && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => {
                      setNovoLogo(null)
                      setForm({ ...form, foto_url: null })
                    }}
                  >
                    {t('admincoop.removerLogo')}
                  </button>
                )}
                <label>
                  {t('admincoop.nome')}
                  <input type="text" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                </label>
                <label>
                  {t('editcoop.descricao')}
                  <textarea rows={3} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
                </label>
                <label>
                  {t('editcoop.localidade')}
                  <input type="text" value={form.localidade} onChange={(e) => setForm({ ...form, localidade: e.target.value })} />
                </label>
                <label>
                  {t('editcoop.email')}
                  <input type="email" value={form.email_publico} onChange={(e) => setForm({ ...form, email_publico: e.target.value })} />
                </label>
                <label>
                  {t('editcoop.site')}
                  <input type="url" value={form.site} placeholder="https://..." onChange={(e) => setForm({ ...form, site: e.target.value })} />
                </label>
                <label>
                  {t('editcoop.telefone')}
                  <input type="tel" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
                </label>
                <fieldset style={{ border: 'none', padding: 0, display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                  {RAMOS_COOPERATIVA.map((r) => (
                    <label key={r} style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.9rem' }}>
                      <input
                        type="checkbox"
                        checked={form.ramos.includes(r)}
                        onChange={(e) => setForm({ ...form, ramos: e.target.checked ? [...form.ramos, r] : form.ramos.filter((x) => x !== r) })}
                      />
                      {t(`ramo.${r}`)}
                    </label>
                  ))}
                </fieldset>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-primary" onClick={guardarEdicao} disabled={aGuardarEdicao}>
                    {aGuardarEdicao ? t('editcoop.aGuardar') : t('editcoop.guardar')}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={cancelarEdicao} disabled={aGuardarEdicao}>
                    {t('admincoop.cancelar')}
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  {c.foto_url && (
                    // eslint-disable-next-line @next/next/no-img-element -- remote logo, host not configured for next/image
                    <img src={c.foto_url} alt="" style={{ width: 40, height: 40, objectFit: 'contain', background: '#fff', borderRadius: 6 }} />
                  )}
                  <div>
                    <strong>{c.nome}</strong>
                    {c.localidade && <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: 'var(--texto-suave)' }}>📍 {c.localidade}</p>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => iniciarEdicao(c)} disabled={aProcessar !== null}>
                    {t('admincoop.editar')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ color: '#614051', borderColor: 'var(--cor-logo)' }}
                    onClick={() => eliminar(c)}
                    disabled={aProcessar !== null}
                  >
                    {aProcessar === `eliminar|${c.id}` ? t('admincoop.aProcessar') : t('admincoop.eliminar')}
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <h2 style={{ marginTop: '2rem' }}>{t('admincoop.mensalidadesTitulo')}</h2>
      <p>{t('admincoop.mensalidadesSubtitulo')}</p>

      <ul className="forum-lista-respostas">
        {cooperativas.map((c) => (
          <li key={c.id} className="forum-resposta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <strong>{c.nome}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
                  {c.stripe_subscription_id ? textoEstado(c.estado) : t('admincoop.semStripe')}
                </p>
              </div>
              {!c.stripe_subscription_id && (
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="email"
                    placeholder={t('admincoop.emailFaturacao')}
                    value={emailsPorCooperativa[c.id] || c.email_faturacao || ''}
                    onChange={(e) => setEmailsPorCooperativa((s) => ({ ...s, [c.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => iniciarCobranca(c.id)}
                    disabled={aProcessar === c.id}
                  >
                    {aProcessar === c.id ? t('admincoop.aProcessar') : t('admincoop.iniciarCobranca')}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h2 style={{ marginTop: '2rem' }}>{t('adminneg.titulo')}</h2>
      <p>{t('adminneg.subtitulo')}</p>

      {mensagemNegocio && <p className="form-mensagem form-mensagem--sucesso">{mensagemNegocio}</p>}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', margin: '1rem 0' }}>
        <button type="button" className="btn btn-primary" onClick={exportarCsvInteressados} disabled={interessados.length === 0}>
          {t('adminneg.exportarCsv')}
        </button>

        <input
          ref={inputFicheiroRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={(e) => {
            const ficheiro = e.target.files?.[0]
            if (ficheiro) importarFicheiroInteressados(ficheiro)
          }}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => inputFicheiroRef.current?.click()}
          disabled={aImportar}
        >
          {aImportar ? t('adminneg.aImportar') : t('adminneg.importarCsv')}
        </button>
      </div>

      <p style={{ fontSize: '0.9rem', color: 'var(--texto-suave)' }}>
        {t('adminneg.total').replace('{n}', String(interessados.length))}
      </p>

      {interessados.length === 0 ? (
        <p className="empty-state">{t('adminneg.semInteressados')}</p>
      ) : (
        <ul className="forum-lista-respostas">
          {interessados.map((i) => (
            <li key={i.email} className="forum-resposta">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>{i.email}</strong>
                <span style={{ fontSize: '0.85rem', color: 'var(--texto-suave)' }}>
                  {new Date(i.criado_em).toLocaleDateString()}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

    </section>
  )
}
