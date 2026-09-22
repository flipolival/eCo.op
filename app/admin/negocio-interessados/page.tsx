'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'

type Interessado = { email: string; criado_em: string }

export default function AdminNegocioInteressadosPage() {
  const { t } = useLocale()
  const [adminUserId, setAdminUserId] = useState<string | null>(null)
  const [ehAdmin, setEhAdmin] = useState<boolean | null>(null)
  const [interessados, setInteressados] = useState<Interessado[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const inputFicheiroRef = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      window.location.assign('/login')
      return
    }
    setAdminUserId(userData.user.id)

    const resposta = await fetch(`/api/admin/listar-interessados-negocio?adminUserId=${userData.user.id}`)
    if (!resposta.ok) {
      setEhAdmin(false)
      setLoading(false)
      return
    }
    const dados = await resposta.json()
    setEhAdmin(true)
    setInteressados(dados.interessados || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch, setState only runs after the await resolves
    carregar()
  }, [carregar])

  function exportarCsv() {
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
      // Aceita tanto um CSV só com emails (uma coluna) como um CSV com
      // cabeçalho "email,..." — extrai sempre o que parecer um email.
      const primeiraColuna = linha.split(',')[0].replace(/^"|"$/g, '').trim()
      if (idx === 0 && primeiraColuna.toLowerCase() === 'email') continue
      if (primeiraColuna) emails.push(primeiraColuna)
    }
    return emails
  }

  async function importarFicheiro(ficheiro: File) {
    if (!adminUserId) return
    setErro('')
    setMensagem('')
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
        setMensagem(t('adminneg.importSucesso').replace('{n}', String(dados.importados)))
        await carregar()
      }
    } catch (e: any) {
      setErro(e?.message || t('adminneg.erroGenerico'))
    } finally {
      setAImportar(false)
      if (inputFicheiroRef.current) inputFicheiroRef.current.value = ''
    }
  }

  if (loading) return <p>{t('adminneg.aCarregar')}</p>
  if (ehAdmin === false) return <p>{t('adminneg.semAcesso')}</p>

  return (
    <section className="form-page">
      <h1>{t('adminneg.titulo')}</h1>
      <p>{t('adminneg.subtitulo')}</p>

      {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      {mensagem && <p className="form-mensagem form-mensagem--sucesso">{mensagem}</p>}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', margin: '1rem 0' }}>
        <button type="button" className="btn btn-primary" onClick={exportarCsv} disabled={interessados.length === 0}>
          {t('adminneg.exportarCsv')}
        </button>

        <input
          ref={inputFicheiroRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={(e) => {
            const ficheiro = e.target.files?.[0]
            if (ficheiro) importarFicheiro(ficheiro)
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
