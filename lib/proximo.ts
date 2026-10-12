// Destinos "?next=" seguros: só caminhos relativos dentro da própria app
// (evita redirecionamentos para sites externos).
export function caminhoSeguro(valor: string | null | undefined): string | null {
  if (!valor) return null
  if (!valor.startsWith('/') || valor.startsWith('//') || valor.startsWith('/\\')) return null
  return valor
}

// Endereço de login que volta ao caminho atual depois de entrar (usar só no browser).
export function loginComRetorno(): string {
  return `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
}
