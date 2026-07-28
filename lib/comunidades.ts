import type { SupabaseClient } from '@supabase/supabase-js'
import type { Comunidade } from '@/lib/supabase'

export async function listarMinhasComunidades(
  supabase: SupabaseClient,
  userId: string
): Promise<Comunidade[]> {
  const { data } = await supabase
    .from('comunidade_membros')
    .select('comunidades(*)')
    .eq('user_id', userId)
    .order('entrou_em', { ascending: true })

  return (data || [])
    .map((linha: any) => linha.comunidades as Comunidade)
    .filter(Boolean)
}

function gerarCodigoConvite(): string {
  const carateres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let codigo = ''
  for (let i = 0; i < 8; i++) {
    codigo += carateres[Math.floor(Math.random() * carateres.length)]
  }
  return codigo
}

export async function criarComunidade(
  supabase: SupabaseClient,
  userId: string,
  nome: string,
  descricao: string
): Promise<{ comunidade?: Comunidade; erro?: string }> {
  const { data: comunidade, error } = await supabase
    .from('comunidades')
    .insert({
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      criado_por: userId,
      codigo_convite: gerarCodigoConvite(),
    })
    .select('*')
    .single()

  if (error || !comunidade) {
    return { erro: error?.message || 'Não foi possível criar a comunidade.' }
  }

  const { error: erroMembro } = await supabase
    .from('comunidade_membros')
    .insert({ comunidade_id: comunidade.id, user_id: userId })

  if (erroMembro) {
    return { erro: erroMembro.message }
  }

  return { comunidade: comunidade as Comunidade }
}

export async function entrarNaComunidade(
  supabase: SupabaseClient,
  userId: string,
  codigo: string
): Promise<{ comunidade?: Comunidade; erro?: string }> {
  const codigoLimpo = codigo.trim().toUpperCase()
  if (!codigoLimpo) return { erro: 'Indica um código de convite.' }

  const { data } = await supabase
    .rpc('obter_comunidade_por_codigo', { p_codigo: codigoLimpo })
    .maybeSingle()
  const comunidade = data as Comunidade | null

  if (!comunidade) return { erro: 'Código de convite inválido.' }

  const { error } = await supabase
    .from('comunidade_membros')
    .insert({ comunidade_id: comunidade.id, user_id: userId, codigo_usado: codigoLimpo })

  if (error) {
    if (error.code === '23505') return { erro: 'Já fazes parte desta comunidade.' }
    return { erro: error.message }
  }

  return { comunidade: comunidade as Comunidade }
}

export async function regenerarCodigoConvite(
  supabase: SupabaseClient,
  comunidadeId: string
): Promise<{ codigo?: string; erro?: string }> {
  const novoCodigo = gerarCodigoConvite()
  const { error } = await supabase
    .from('comunidades')
    .update({ codigo_convite: novoCodigo })
    .eq('id', comunidadeId)

  if (error) return { erro: error.message }
  return { codigo: novoCodigo }
}

export async function sairDaComunidade(
  supabase: SupabaseClient,
  userId: string,
  comunidadeId: string
): Promise<{ erro?: string }> {
  const { error } = await supabase
    .from('comunidade_membros')
    .delete()
    .eq('comunidade_id', comunidadeId)
    .eq('user_id', userId)

  if (error) return { erro: error.message }
  return {}
}
