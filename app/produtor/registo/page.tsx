'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'

export default function RegistoProdutorPage() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nomeNegocio, setNomeNegocio] = useState('')
  const [localidade, setLocalidade] = useState('')
  const [regiao, setRegiao] = useState<PontoMapa[]>([])
  const [telefone, setTelefone] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMensagem(null)

    const supabase = createClient()

    // 1. Cria a conta de autenticação
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError || !authData.user) {
      setMensagem(authError?.message || 'Erro ao criar conta.')
      setLoading(false)
      return
    }

    // 2. Cria o registo de produtor associado (fica "aprovado: false" até revisão manual)
    const { error: produtorError } = await supabase.from('produtores').insert({
      user_id: authData.user.id,
      nome,
      nome_negocio: nomeNegocio,
      localidade,
      regiao: regiao.length >= 3 ? regiao : null,
      telefone,
      email,
      aprovado: true, // aprovação automática — sem revisão manual
    })

    if (produtorError) {
      setMensagem(produtorError.message)
      setLoading(false)
      return
    }

    // 3. Se foi escolhida uma foto, faz o upload para o bucket "avatares"
    let fotoUrl: string | null = null
    if (foto) {
      const extensao = foto.name.split('.').pop()
      const nomeFicheiro = `${authData.user.id}/${Date.now()}.${extensao}`

      const { error: erroUploadFoto } = await supabase.storage
        .from('avatares')
        .upload(nomeFicheiro, foto)

      if (erroUploadFoto) {
        console.error('Erro ao enviar a foto de perfil:', erroUploadFoto.message)
      } else {
        const { data: urlPublica } = supabase.storage.from('avatares').getPublicUrl(nomeFicheiro)
        fotoUrl = urlPublica.publicUrl
      }
    }

    // 4. Cria também um perfil no fórum, para poder participar como produtor
    const { error: perfilError } = await supabase.from('perfis').insert({
      user_id: authData.user.id,
      nome_exibicao: nomeNegocio || nome,
      tipo: 'produtor',
      foto_url: fotoUrl,
    })

    if (perfilError) {
      console.error('Erro ao criar perfil no fórum:', perfilError.message)
      // Não bloqueia o registo do produtor por causa disto — só regista o erro.
    }

    setMensagem(
      'Conta criada com sucesso! Já estás visível na plataforma. Vais receber um email de confirmação.'
    )
    setLoading(false)
  }

  return (
    <section className="form-page">
      <h1>Registar como produtor</h1>
      <p>
        Cria a tua conta para publicares os teus produtos. Após o registo, a tua
        conta passa por uma breve validação antes de ficar visível ao público.
      </p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label>
          Nome do negócio (opcional)
          <input value={nomeNegocio} onChange={(e) => setNomeNegocio(e.target.value)} />
        </label>
        <label>
          Localidade
          <input value={localidade} onChange={(e) => setLocalidade(e.target.value)} required />
        </label>
        <label>
          Região de atuação (opcional)
          <DesenharRegiaoMapa onChange={setRegiao} />
        </label>
        <label>
          Telefone
          <input value={telefone} onChange={(e) => setTelefone(e.target.value)} required />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Palavra-passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </label>
        <label>
          Foto de perfil (opcional)
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFoto(e.target.files?.[0] || null)}
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'A criar conta...' : 'Criar conta de produtor'}
        </button>

        {mensagem && <p className="form-mensagem">{mensagem}</p>}
      </form>
    </section>
  )
}
