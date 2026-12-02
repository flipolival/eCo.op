import { lerEnv } from '@/lib/env'

/**
 * Endereço base da app (sem "/" final) para montar links de regresso (Stripe, etc.).
 * Usa NEXT_PUBLIC_SITE_URL; se faltar ou não for um http(s) válido, usa a origem do
 * próprio pedido. Antes, sem a variável o link ficava "undefined/perfil?mensalidade=ok",
 * que o Stripe recusa ou que deixa a pessoa numa página inexistente depois de pagar.
 */
export function urlBaseDoPedido(request: Request): string {
  const configurado = lerEnv('NEXT_PUBLIC_SITE_URL')
  if (configurado) {
    try {
      const url = new URL(configurado)
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.origin
    } catch {
      // valor inválido: usa a origem do pedido
    }
  }
  return new URL(request.url).origin
}
