import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { caminhoSeguro } from '@/lib/proximo'

// Rota para onde o link do email de confirmação aponta (ver `emailRedirectTo`
// nos formulários de registo). O Supabase acrescenta um parâmetro `code` ao
// URL; aqui trocamos esse código por uma sessão válida e redirecionamos o
// utilizador já com sessão iniciada.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const proximoExplicito = caminhoSeguro(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      let proximo = proximoExplicito ?? '/forum'

      // Sem destino explícito: produtor vai para o dashboard, todos os
      // outros (consumidor, negócio) vão para o fórum.
      if (!proximoExplicito && data.user) {
        const { data: produtor } = await supabase
          .from('produtores')
          .select('id')
          .eq('user_id', data.user.id)
          .maybeSingle()
        if (produtor) proximo = '/produtor/dashboard'
      }

      // O destino pode já ter parâmetros (ex: ?codigo=...), por isso não se junta "?" à mão.
      const destino = new URL(proximo, origin)
      destino.searchParams.set('confirmado', '1')
      return NextResponse.redirect(destino)
    }
  }

  // Código em falta, inválido ou expirado
  return NextResponse.redirect(`${origin}/login?erro=confirmacao`)
}
