import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Refresca o token de sessão do Supabase em cada pedido de página e
// reescreve os cookies. Sem isto, em Server Components o refresh falha
// em silêncio (lib/supabase-server.ts não consegue gravar cookies).
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesParaGravar: { name: string; value: string; options: CookieOptions }[]) {
          cookiesParaGravar.forEach(({ name, value }) => request.cookies.set(name, value))
          resposta = NextResponse.next({ request })
          cookiesParaGravar.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options))
        },
      },
    }
  )

  // getUser() valida o token junto do Supabase e dispara o refresh se necessário.
  await supabase.auth.getUser()

  return resposta
}

export const config = {
  // Páginas apenas: exclui /api (usa tokens Bearer e webhooks), ficheiros do
  // Next e recursos estáticos.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js)$).*)'],
}
