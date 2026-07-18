/**
 * A Push API do browser exige a chave pública VAPID como um Uint8Array,
 * mas nós guardamo-la como uma string base64url (mais fácil de pôr numa
 * variável de ambiente). Esta função faz a conversão.
 */
export function base64UrlParaUint8Array(base64Url: string): Uint8Array {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/')
  const bruto = window.atob(base64)
  const saida = new Uint8Array(bruto.length)
  for (let i = 0; i < bruto.length; i++) {
    saida[i] = bruto.charCodeAt(i)
  }
  return saida
}