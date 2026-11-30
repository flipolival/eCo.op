import type { NextConfig } from 'next'

const emDev = process.env.NODE_ENV !== 'production'

// CSP em modo ENFORCE: o browser bloqueia o que não estiver na lista.
// O Leaflet (mapas) é carregado de https://unpkg.com (versão fixa 1.9.4, ver
// os componentes de mapa), por isso unpkg.com está permitido em script-src e
// style-src. Se instalares o Leaflet localmente (npm i leaflet), tira-o daqui.
// Para voltar a só registar violações sem bloquear, usa o cabeçalho
// 'Content-Security-Policy-Report-Only'.
const UNPKG = 'https://unpkg.com'
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${UNPKG}${emDev ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline' ${UNPKG}`,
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
