// Política de segurança de conteúdo (CSP) do site.
//
// Há duas políticas:
//  - permissiva: a que está em vigor hoje. Mantém 'unsafe-inline' em script-src
//    (o Next.js injeta scripts inline) mas já não permite scripts de terceiros.
//  - estrita: usa um nonce por pedido + 'strict-dynamic', sem 'unsafe-inline'.
//    É gerada no proxy.ts. Começa em modo "só registar" (Report-Only): o
//    browser não bloqueia nada, só mostra na consola do DevTools o que
//    bloquearia. Depois de navegares pelo site sem violações, muda
//    CSP_ESTRITA_EM_ENFORCE para true para a passar a obrigatória.
export const CSP_ESTRITA_EM_ENFORCE = false

const emDev = process.env.NODE_ENV !== 'production'

// Diretivas comuns às duas políticas (tudo menos script-src).
const comuns = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://nominatim.openstreetmap.org",
  "frame-src 'self' https://www.openstreetmap.org https://checkout.stripe.com",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'self'",
]

export function cspPermissiva(): string {
  return [...comuns, `script-src 'self' 'unsafe-inline'${emDev ? " 'unsafe-eval'" : ''}`].join('; ')
}

export function cspEstrita(nonce: string): string {
  return [...comuns, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${emDev ? " 'unsafe-eval'" : ''}`].join('; ')
}
