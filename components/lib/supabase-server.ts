import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Cliente Supabase para usar em route handlers / servidor (Next.js App
// Router), que lê e escreve a sessão através dos cookies do pedido.
// Necessário para completar o fluxo de confirmação de email (PKCE): o
// link enviado por email chega a uma rota do servidor, que troca o
// código pela sessão e tem de conseguir gravar essa sessão em cookies.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesParaGravar: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesParaGravar.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // O método `set` pode falhar quando chamado a partir de um
            // Server Component (só é permitido em route handlers/middleware).
            // Pode ignorar-se aqui, desde que haja middleware a refrescar a sessão.
          }
        },
      },
    }
  )
}
