import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { criarCsp } from '@/lib/csp'

// Refresca o token de sessão do Supabase em cada pedido de página e
// reescreve os cookies. Sem isto, em Server Components o refresh falha
// em silêncio (lib/supabase-server.ts não consegue gravar cookies).
//
// Também gera o nonce do Content-Security-Policy: um valor aleatório novo em
// cada pedido, que o Next lê do cabeçalho do pedido para marcar os seus scripts
// (ver lib/csp.ts). O layout obriga a renderizar as páginas por pedido, porque
// o nonce não pode estar numa página pré-gerada.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = criarCsp({ nonce })
  const cabecalhosDoPedido = new Headers(request.headers)
  cabecalhosDoPedido.set('x-nonce', nonce)
  cabecalhosDoPedido.set('Content-Security-Policy', csp)

  function novaResposta() {
    const r = NextResponse.next({ request: { headers: cabecalhosDoPedido } })
    r.headers.set('Content-Security-Policy', csp)
    return r
  }

  let resposta = novaResposta()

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
          // O pedido que segue para a página tem de levar os cookies já renovados.
          const cookies = request.headers.get('cookie')
          if (cookies !== null) cabecalhosDoPedido.set('cookie', cookies)
          resposta = novaResposta()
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
