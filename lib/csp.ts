/**
 * Content-Security-Policy da app, em modo ENFORCE: o browser bloqueia o que
 * não estiver na lista.
 *
 * Páginas: o proxy (proxy.ts) gera um nonce por pedido e usa criarCsp({ nonce }).
 * Com um nonce, os scripts só correm se o Next os marcar com esse nonce (o que
 * faz sozinho, ao ler este cabeçalho no pedido) ou se forem carregados por um
 * script com nonce ('strict-dynamic'). Um XSS por injeção de HTML deixa de
 * conseguir executar JavaScript. 'unsafe-inline' fica só como reserva para
 * browsers antigos sem suporte a nonces: os modernos ignoram-no quando há nonce.
 *
 * Sem nonce (rotas que não passam pelo proxy: /api, /sw.js) mantém-se a versão
 * antiga, com 'unsafe-inline'.
 *
 * O Leaflet (mapas) é servido pelo próprio site (public/leaflet/, copiado de
 * node_modules por scripts/copiar-leaflet.mjs no postinstall), por isso não há
 * scripts nem estilos de terceiros em script-src / style-src.
 * Para voltar a só registar violações sem bloquear, usa o cabeçalho
 * 'Content-Security-Policy-Report-Only'.
 */
export function criarCsp({ nonce }: { nonce?: string } = {}): string {
  const emDev = process.env.NODE_ENV !== 'production'
  const scripts = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-inline'${emDev ? " 'unsafe-eval'" : ''}`
    : `script-src 'self' 'unsafe-inline'${emDev ? " 'unsafe-eval'" : ''}`
  return [
    "default-src 'self'",
    scripts,
    // Os atributos style="..." do React precisam de 'unsafe-inline' (não há nonce para eles).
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
  ].join('; ')
}
