import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { erroServidor } from '@/lib/erroServidor'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// Confirma que o token pertence mesmo ao userId indicado, antes de
// gravar/remover nada — evita que alguém grave subscrições em nome de
// outra pessoa.
async function confirmarUtilizador(userId: string, accessToken: string) {
  const supabaseVerificacao = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data, error } = await supabaseVerificacao.auth.getUser(accessToken)
  return !error && data.user && data.user.id === userId
}

export async function POST(request: NextRequest) {
  const { userId, accessToken, subscription } = await request.json()

  if (!userId || !accessToken || !subscription?.endpoint) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }
  if (!(await confirmarUtilizador(userId, accessToken))) {
    return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 })
  }

  const supabase = obterClienteAdmin()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      chave_p256dh: subscription.keys.p256dh,
      chave_auth: subscription.keys.auth,
    },
    { onConflict: 'endpoint' }
  )

  if (error) {
    return erroServidor('push-subscricao', error, 'Não foi possível guardar a subscrição.', 500)
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: NextRequest) {
  const { userId, accessToken, endpoint } = await request.json()

  if (!userId || !accessToken || !endpoint) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }
  if (!(await confirmarUtilizador(userId, accessToken))) {
    return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 })
  }

  const supabase = obterClienteAdmin()
  await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', userId)

  return NextResponse.json({ ok: true })
}
