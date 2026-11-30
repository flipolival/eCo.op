import { NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'

/** Cliente com a chave de serviço (ignora a RLS). Só para usar no servidor. */
export function criarClienteServico() {
  return createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

/**
 * Identifica quem faz o pedido pela sessão (cookies) — nunca por um id
 * enviado pelo cliente. Devolve o utilizador, o cliente de sessão (sujeito
 * à RLS, para ler como esta pessoa) e o cliente de serviço, ou uma resposta
 * 401 pronta a devolver.
 */
export async function exigirUtilizador() {
  const sessao = await createClientServer()
  const { data } = await sessao.auth.getUser()
  if (!data.user) {
    return { erro: NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 }) }
  }
  return { user: data.user, sessao, supabase: criarClienteServico() }
}

/** Como exigirUtilizador, mas sem sessão devolve null em vez de um erro. */
export async function obterUtilizadorOpcional() {
  const sessao = await createClientServer()
  const { data } = await sessao.auth.getUser()
  return data.user ?? null
}
