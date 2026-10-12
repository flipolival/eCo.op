import { NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'

/**
 * Confirma, pela sessão iniciada, que quem faz o pedido é administrador
 * (perfis.eh_admin). Devolve o cliente com permissões de serviço, ou uma
 * resposta de erro pronta a devolver.
 */
export async function exigirAdmin() {
  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  if (!userData.user) {
    return { erro: NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 }) }
  }

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: perfil } = await supabase.from('perfis').select('eh_admin').eq('user_id', userData.user.id).maybeSingle()
  if (!perfil?.eh_admin) {
    return { erro: NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 }) }
  }

  return { supabase }
}
