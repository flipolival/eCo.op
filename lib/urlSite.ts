/**
 * Endereço do site de uma cooperativa (cooperativas.site): normalização e validação
 * num só sítio, usadas ao gravar (formulários e API) e ao mostrar a ligação.
 *
 * Gravado sempre com esquema: quem escreve "www.x.pt" fica com "https://www.x.pt".
 * Sem esquema, um href="www.x.pt" é tratado pelo browser como caminho relativo
 * (ligação partida para ecoop-app.com/cooperativas/www.x.pt).
 *
 * O formato aceite TEM de coincidir com o CHECK da base de dados
 * (migration_validar_site_cooperativa.sql): http(s)://anfitrião.com-ponto[/...],
 * sem espaços e sem credenciais (utilizador:palavra-passe@).
 */
export const SITE_MAX = 300

const FORMATO_SITE = /^https?:\/\/[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$/i

export type ResultadoSite = { ok: true; url: string | null } | { ok: false }

/**
 * Normaliza o que a pessoa escreveu. Vazio → { ok: true, url: null }.
 * Inválido (esquema que não é http/https, espaços, sem domínio, credenciais,
 * demasiado longo) → { ok: false }.
 */
export function normalizarSite(entrada: unknown): ResultadoSite {
  if (entrada === null || entrada === undefined) return { ok: true, url: null }
  if (typeof entrada !== 'string') return { ok: false }

  let texto = entrada.trim()
  if (texto === '') return { ok: true, url: null }

  if (/^https?:\/\//i.test(texto)) {
    // Já tem esquema permitido.
  } else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(texto) || /^(javascript|data|vbscript|file|mailto|tel|blob):/i.test(texto)) {
    // Outro esquema (ftp://, javascript:, ...): não é um site.
    return { ok: false }
  } else {
    // "//www.x.pt" (relativo ao protocolo) ou "www.x.pt"
    texto = `https://${texto.replace(/^\/\//, '')}`
  }

  if (texto.length > SITE_MAX || !FORMATO_SITE.test(texto)) return { ok: false }
  try {
    const url = new URL(texto)
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) return { ok: false }
  } catch {
    return { ok: false }
  }
  return { ok: true, url: texto }
}

/**
 * href para mostrar. Tolera dados antigos sem esquema ("www.x.pt"); devolve null
 * se o valor não for um site válido (nesse caso mostra-se só o texto, sem ligação).
 */
export function hrefDoSite(site: string | null | undefined): string | null {
  const r = normalizarSite(site)
  return r.ok ? r.url : null
}
