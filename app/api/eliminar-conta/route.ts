import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  const { userId, accessToken } = await request.json()

  if (!userId || !accessToken) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  // Cliente com a chave anon, só para confirmar que o token pertence realmente a este utilizador
  const supabaseVerificacao = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data: userData, error: userError } = await supabaseVerificacao.auth.getUser(accessToken)

  if (userError || !userData.user || userData.user.id !== userId) {
    return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 })
  }

  // Cliente com a chave de serviço (só corre no servidor), com permissões para apagar contas
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ sucesso: true })
}
