import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { erroServidor } from '@/lib/erroServidor'

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 })
  }

  const token = authHeader.replace('Bearer ', '')

  // Cliente "normal" só para confirmar quem é o utilizador a partir do token
  const supabaseVerificacao = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data: userData, error: userError } = await supabaseVerificacao.auth.getUser(token)

  if (userError || !userData.user) {
    return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 })
  }

  // Cliente com privilégios de administrador, só usado no servidor,
  // nunca exposto ao browser.
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userData.user.id)

  if (deleteError) {
    return erroServidor('excluir-conta', deleteError, 'Não foi possível excluir a conta.', 500)
  }

  // Como as tabelas produtores, perfis, forum_topicos e forum_respostas têm
  // "on delete cascade" associado ao user_id/autor_id, os dados relacionados
  // são apagados automaticamente pela base de dados.
  return NextResponse.json({ success: true })
}
