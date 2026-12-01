// Destinos "?next=" seguros: só caminhos relativos dentro da própria app
// (evita redirecionamentos para sites externos).
//
// O parser de URLs do browser/Node remove tabs e quebras de linha em qualquer
// posição, por isso "/\t/evil.com" vira "//evil.com" (site externo). Por isso:
//  1) rejeitam-se caracteres de controlo e barras invertidas;
//  2) confirma-se, resolvendo o URL, que a origem continua a ser a da app.
export function caminhoSeguro(valor: string | null | undefined): string | null {
  if (!valor) return null
  if (/[\u0000-\u001f\u007f\\]/.test(valor)) return null
  if (!valor.startsWith('/') || valor.startsWith('//')) return null

  try {
    const base = 'http://caminho-seguro.invalid'
    const resolvido = new URL(valor, base)
    if (resolvido.origin !== base) return null
  } catch {
    return null
  }
  return valor
}

// Endereço de login que volta ao caminho atual depois de entrar (usar só no browser).
export function loginComRetorno(): string {
  return `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
}
