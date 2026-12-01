import type { NextConfig } from 'next'

const emDev = process.env.NODE_ENV !== 'production'

// CSP em modo ENFORCE: o browser bloqueia o que não estiver na lista.
// O Leaflet (mapas) é servido pelo próprio site (public/leaflet/, copiado de
// node_modules por scripts/copiar-leaflet.mjs no postinstall), por isso não há
// scripts nem estilos de terceiros em script-src / style-src.
// Para voltar a só registar violações sem bloquear, usa o cabeçalho
// 'Content-Security-Policy-Report-Only'.
// Limitação conhecida: 'unsafe-inline' em script-src enfraquece o CSP (um XSS
// por injeção de HTML continuaria a executar). É o habitual no Next sem nonces.
// Melhoria futura: gerar um nonce por pedido em proxy.ts e usar 'nonce-...' +
// 'strict-dynamic'; obriga a renderização dinâmica de todas as páginas.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${emDev ? " 'unsafe-eval'" : ''}`,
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

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ]
  },
}

export default nextConfig
