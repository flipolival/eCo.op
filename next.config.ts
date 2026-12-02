import type { NextConfig } from 'next'
import { criarCsp } from './lib/csp'

const cabecalhosDeSeguranca = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
]

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: '/(.*)', headers: cabecalhosDeSeguranca },
      // O CSP das PÁGINAS, com nonce por pedido, vem do proxy.ts. Aqui fica o
      // CSP fixo das rotas que não passam por lá.
      { source: '/api/:path*', headers: [{ key: 'Content-Security-Policy', value: criarCsp() }] },
      { source: '/sw.js', headers: [{ key: 'Content-Security-Policy', value: criarCsp() }] },
    ]
  },
}

export default nextConfig
