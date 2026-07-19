import { createClient } from '@/lib/supabase'
import type { Perfil } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

async function getPerfil(id: string): Promise<Perfil | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('perfis')
    .select('*')
    .eq('user_id', id)
    .maybeSingle()

  if (error) {
    console.error(error)
    return null
  }
  return data as unknown as Perfil
}

export default async function PerfilPublicoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const perfil = await getPerfil(id)

  if (!perfil) return <p>Utilizador não encontrado.</p>

  return (
    <section className="form-page">
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', margin: '1.5rem 0' }}>
        {perfil.foto_url ? (
          <img
            src={perfil.foto_url}
            alt={perfil.nome_exibicao}
            style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: '50%' }}
          />
        ) : (
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: '50%',
              background: 'var(--creme-escuro)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
            }}
          >
            {perfil.nome_exibicao ? perfil.nome_exibicao[0].toUpperCase() : '?'}
          </div>
        )}
        <div>
          <h1 style={{ margin: 0 }}>{perfil.nome_exibicao}</h1>
          <p style={{ margin: 0, opacity: 0.7 }}>
            {perfil.tipo === 'negocio' ? 'Negócio' : 'Consumidor'}
          </p>
        </div>
      </div>

      <a href={`/mensagens/${id}`} className="btn btn-secondary">Enviar mensagem</a>
    </section>
  )
}
