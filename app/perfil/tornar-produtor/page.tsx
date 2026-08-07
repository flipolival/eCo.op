'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'
import { useLocale } from '@/lib/i18n'

export default function TornarProdutorPage() {
  const { t } = useLocale()
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [jaEProdutor, setJaEProdutor] = useState(false)
  const [loading, setLoading] = useState(true)

  const [nome, setNome] = useState('')
  const [nomeNegocio, setNomeNegocio] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [telefone, setTelefone] = useState('')
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')
  const [concluido, setConcluido] = useState(false)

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
        setNome(perfil.nome_exibicao || '')
        setFotoUrl(perfil.foto_url || null)
        if (perfil.tipo === 'produtor') setJaEProdutor(true)
      }

      setLoading(false)
    }
    carregar()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return

    setAGuardar(true)
    setErro('')

    const supabase = createClient()

    // upsert (não insert): quem já foi produtor antes e deixou de ser já
    // tem uma linha em "produtores" (não é apagada ao mudar de tipo, para
    // preservar o histórico) — sem isto, o insert falhava com "duplicate
    // key value violates unique constraint produtores_user_id_key".
    const { error: erroProdutor } = await supabase.from('produtores').upsert(
      {
        user_id: userId,
        nome: nome.trim(),
        nome_negocio: nomeNegocio.trim() || null,
        localidade: localidade.trim() || null,
        regiao: regiao.length >= 3 ? regiao : null,
        telefone: telefone.trim() || null,
        foto_url: fotoUrl,
        aprovado: true,
      },
      { onConflict: 'user_id' }
    )

    if (erroProdutor) {
      setErro(t('tprod.erro') + erroProdutor.message)
      setAGuardar(false)
      return
    }

    await supabase.from('perfis').update({ tipo: 'produtor' }).eq('user_id', userId)

    // Início do período de teste de 60 dias, tal como acontece para
    // quem já se regista diretamente como produtor — se a linha já
    // existir (já tinha sido produtor antes), o conflito é ignorado
    // propositadamente, sem reiniciar o período de teste.
    await supabase.from('mensalidades').upsert(
      { user_id: userId, tipo: 'produtor' },
      { onConflict: 'user_id', ignoreDuplicates: true }
    )

    setConcluido(true)
    setAGuardar(false)
  }

  if (loading) return <p>{t('encp.aCarregar')}</p>

  if (jaEProdutor) {
    return (
      <section className="form-page">
        <h1>{t('tprod.titulo')}</h1>
        <p>{t('tprod.jaEsProdutor')}</p>
        <a href="/produtor/dashboard" className="btn btn-primary">{t('tprod.irParaPainel')}</a>
      </section>
    )
  }

  if (concluido) {
    return (
      <section className="form-page">
        <h1>{t('tprod.titulo')}</h1>
        <p className="form-mensagem">{t('tprod.sucesso')}</p>
        <a href="/produtor/dashboard" className="btn btn-primary">{t('tprod.irParaPainel')}</a>
      </section>
    )
  }

  return (
    <section className="form-page">
      <h1>{t('tprod.titulo')}</h1>
      <p>{t('tprod.subtitulo')}</p>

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
        <label>
          {t('regp.telefone')}
          <input value={telefone} onChange={(e) => setTelefone(e.target.value)} required />
        </label>

        <button type="submit" className="btn btn-primary" disabled={aGuardar}>
          {aGuardar ? t('tprod.aProcessar') : t('tprod.botao')}
        </button>
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
