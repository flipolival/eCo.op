'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'

export default function EditarPerfilPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [tipo, setTipo] = useState('consumidor')
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [novaFoto, setNovaFoto] = useState<File | null>(null)
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [regiaoInicial, setRegiaoInicial] = useState<PontoMapa[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [aGuardar, setAGuardar] = useState(false)
  const [aEliminar, setAEliminar] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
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
        setTipo(perfil.tipo)
        setFotoUrl(perfil.foto_url || null)
        setRegiaoInicial((perfil.regiao as PontoMapa[]) || null)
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
    let novoFotoUrl = fotoUrl
    if (novaFoto) {
      const extensao = novaFoto.name.split('.').pop()
      const nomeFicheiro = `${userId}/${Date.now()}.${extensao}`

      const { error: erroUploadFoto } = await supabase.storage
        .from('avatares')
        .upload(nomeFicheiro, novaFoto)

      if (erroUploadFoto) {
        setErro('Erro ao enviar a foto: ' + erroUploadFoto.message)
        setAGuardar(false)
        return
      }

      const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
      novoFotoUrl = urlPublica.publicUrl
    }

    // upsert: cria o perfil se ainda não existir, ou atualiza se já existir
    const { error } = await supabase
      .from('perfis')
      .upsert({ user_id: userId, nome_exibicao: nomeExibicao, tipo, foto_url: novoFotoUrl, regiao: regiao.length >= 3 ? regiao : null }, { onConflict: 'user_id' })

    if (error) {
      setErro(error.message)
      setAGuardar(false)
      return
    }

    // Se for produtor, mantém também o nome do negócio sincronizado
    if (tipo === 'produtor') {
      await supabase
        .from('produtores')
        .update({ nome_negocio: nomeExibicao })
        .eq('user_id', userId)
    }

    setAGuardar(false)
    router.push('/perfil')
  }

  async function handleEliminarConta() {
    const confirmar = window.confirm(
      'Tens a certeza que queres eliminar a tua conta? Esta ação é irreversível e vai apagar o teu perfil, produtos e tópicos/respostas do fórum.'
    )
    if (!confirmar) return

    setAEliminar(true)
    setErro(null)
    const supabase = createClient()
    const { data: sessionData } = await supabase.auth.getSession()

    if (!sessionData.session) {
      setErro('Sessão expirada. Inicia sessão de novo.')
      setAEliminar(false)
      return
    }

    const resposta = await fetch('/api/excluir-conta', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
    })
    const resultado = await resposta.json()

    if (!resposta.ok) {
      setErro(resultado.error || 'Erro ao eliminar a conta.')
      setAEliminar(false)
      return
    }

    await supabase.auth.signOut()
    router.push('/')
  }

  if (loading) return <p>A carregar...</p>

  return (
    <section className="form-page">
      <h1>Editar perfil</h1>
      <p>Este é o nome que aparece junto aos teus tópicos e respostas no fórum.</p>

      <form onSubmit={handleSubmit} className="form">
        {fotoUrl && (
          <img
            src={fotoUrl}
            alt="Foto de perfil"
            style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
          />
        )}
        <label>
          Foto de perfil
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setNovaFoto(e.target.files?.[0] || null)}
          />
        </label>
        <label>
          Nome de utilizador
          <input
            value={nomeExibicao}
            onChange={(e) => setNomeExibicao(e.target.value)}
            required
          />
        </label>
        <label>
          A minha região (opcional)
          <DesenharRegiaoMapa valorInicial={regiaoInicial} onChange={setRegiao} />
        </label>
        <div className="form-row">
          <button type="submit" className="btn btn-primary" disabled={aGuardar}>
            {aGuardar ? 'A guardar...' : 'Guardar alterações'}
          </button>
          <a href="/perfil" className="btn btn-secondary">Cancelar</a>
        </div>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>

      <div className="produtor-box" style={{ marginTop: '1.5rem' }}>
        <p>Eliminar a tua conta remove permanentemente o teu perfil, produtos e participação no fórum.</p>
        <button
          className="btn btn-secondary"
          style={{ borderColor: '#b5652a', color: '#b5652a' }}
          onClick={handleEliminarConta}
          disabled={aEliminar}
        >
          {aEliminar ? 'A eliminar...' : 'Eliminar conta'}
        </button>
      </div>
    </section>
  )
}
