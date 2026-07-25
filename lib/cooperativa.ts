import { createClient } from '@/lib/supabase'

/**
 * Vai buscar o nome da cooperativa de um utilizador, mas só se já
 * estiver confirmada por um administrador — pedidos pendentes não
 * são mostrados publicamente. Usado em produtos, serviços, itens da
 * biblioteca e materiais do roteiro, para mostrar "Cooperativa: X"
 * junto de quem publicou.
 */
export async function getCooperativaConfirmada(userId: string | undefined | null): Promise<string | null> {
  if (!userId) return null
  const supabase = createClient()
  const { data } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', userId)
    .maybeSingle()
  if (!data?.cooperativa_nome || !data.cooperativa_confirmada) return null
  return data.cooperativa_nome
}
