/**
 * Validação do que o browser envia ao subscrever notificações push.
 *
 * O servidor faz depois um pedido HTTP a `endpoint` sempre que a pessoa é
 * notificada. Se aceitássemos qualquer URL, uma conta autenticada fazia o
 * servidor pedir endereços à escolha dela (SSRF cego, incluindo a rede
 * interna). Por isso só se aceitam os serviços de push dos browsers.
 */

const MAX_ENDPOINT = 2048

// Serviços de push conhecidos: Chrome/Edge/Samsung/Android (FCM), Firefox
// (Mozilla autopush), Edge/Windows (WNS) e Safari (Apple).
const HOSTS_EXATOS = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])
const SUFIXOS = ['.push.services.mozilla.com', '.notify.windows.com', '.push.apple.com']

export function endpointPushValido(valor: unknown): valor is string {
  if (typeof valor !== 'string' || valor.length === 0 || valor.length > MAX_ENDPOINT) return false

  let url: URL
  try {
    url = new URL(valor)
  } catch {
    return false
  }

  if (url.protocol !== 'https:') return false
  if (url.username || url.password) return false
  if (url.port && url.port !== '443') return false

  const host = url.hostname.toLowerCase()
  return HOSTS_EXATOS.has(host) || SUFIXOS.some((sufixo) => host.endsWith(sufixo))
}

const BASE64URL = /^[A-Za-z0-9_-]+$/

function descodificar(valor: unknown): Buffer | null {
  if (typeof valor !== 'string') return null
  const semPadding = valor.replace(/=+$/, '')
  if (!semPadding || semPadding.length > 128 || !BASE64URL.test(semPadding)) return null
  return Buffer.from(semPadding, 'base64url')
}

/**
 * Chaves da subscrição (RFC 8291): p256dh é um ponto P-256 não comprimido
 * (65 bytes, começa por 0x04) e auth são 16 bytes. Devolve null se faltarem
 * ou não tiverem este formato, em vez de deixar a rota rebentar mais à frente.
 */
export function chavesPushValidas(keys: unknown): { p256dh: string; auth: string } | null {
  if (!keys || typeof keys !== 'object') return null
  const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown }

  const p = descodificar(p256dh)
  const a = descodificar(auth)
  if (!p || p.length !== 65 || p[0] !== 4) return null
  if (!a || a.length !== 16) return null

  return { p256dh: p256dh as string, auth: auth as string }
}
