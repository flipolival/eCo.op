import { createClient } from '@/lib/supabase-server'

/**
 * Vai buscar o nome da cooperativa de um utilizador, mas só se já
 * estiver confirmada por um administrador — pedidos pendentes não
 * são mostrados publicamente. Usado em produtos, serviços, itens da
 * biblioteca e materiais do roteiro, para mostrar "Cooperativa: X"
 * junto de quem publicou.
 *
 * Só chamar a partir de Server Components / route handlers — usa o
 * cliente com cookies para que a leitura de "perfis" (restrita a
 * quem tem sessão iniciada) funcione para quem está autenticado.
 */
export async function getCooperativaConfirmada(userId: string | undefined | null): Promise<string | null> {
  if (!userId) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', userId)
    .maybeSingle()
  if (!data?.cooperativa_nome || !data.cooperativa_confirmada) return null
  return data.cooperativa_nome
}
