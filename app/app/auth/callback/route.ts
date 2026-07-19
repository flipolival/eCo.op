import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

// Rota para onde o link do email de confirmação aponta (ver `emailRedirectTo`
// nos formulários de registo). O Supabase acrescenta um parâmetro `code` ao
// URL; aqui trocamos esse código por uma sessão válida e redirecionamos o
// utilizador já com sessão iniciada.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const proximo = searchParams.get('next') ?? '/perfil'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${origin}${proximo}?confirmado=1`)
    }
  }

  // Código em falta, inválido ou expirado
  return NextResponse.redirect(`${origin}/login?erro=confirmacao`)
}
