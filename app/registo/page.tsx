'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { PontoMapa } from '@/lib/supabase'
import DesenharRegiaoMapa from '@/components/DesenharRegiaoMapa'

export default function RegistoConsumidorPage() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [tipo, setTipo] = useState<'consumidor' | 'negocio'>('consumidor')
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
        },
      },
    })

    if (authError || !authData.user) {
      setErro(authError?.message || 'Erro ao criar conta.')
      setLoading(false)
      return
    }

    // 2. Se foi escolhida uma foto, faz o upload para o bucket "avatares".
    // Só é possível já aqui se houver sessão ativa imediatamente (ou seja,
    // se a confirmação de email estiver desativada) — caso contrário, a
    // pessoa pode adicionar uma foto mais tarde a partir do seu perfil.
    if (foto && authData.session) {
      const extensao = foto.name.split('.').pop()
      const nomeFicheiro = `${authData.user.id}/${Date.now()}.${extensao}`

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
      router.push('/forum')
      return
    }

    setMensagem('Conta criada com sucesso! Verifica o teu email para confirmar a conta, depois inicia sessão.')
    setLoading(false)
  }

  return (
    <section className="form-page">
      <h1>Criar conta</h1>
      <p>Regista-te como visitante/consumidor para poderes participar no fórum. Se és produtor, usa o <a href="/produtor/registo">registo de produtor</a> em vez deste.</p>

      <form onSubmit={handleSubmit} className="form">
        <label>
          Nome a mostrar no fórum
          <input value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label>
          Tipo de conta
          <select value={tipo} onChange={(e) => setTipo(e.target.value as 'consumidor' | 'negocio')}>
            <option value="consumidor">Consumidor (compras pessoais)</option>
            <option value="negocio">Negócio (compras para revenda/restauração)</option>
          </select>
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Zona de interesse (opcional)
          <DesenharRegiaoMapa onChange={setRegiao} />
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
          {loading ? 'A criar conta...' : 'Criar conta'}
        </button>
        {mensagem && <p className="form-mensagem">{mensagem}</p>}
        {erro && <p className="form-mensagem form-mensagem--erro">{erro}</p>}
      </form>
    </section>
  )
}
