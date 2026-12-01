/**
 * Só se mostram imagens do próprio armazenamento da app (bucket público
 * "forum-anexos" do Supabase). Uma imagem noutro endereço (`![x](https://...)`)
 * serviria de "pixel de rastreio": o servidor de quem a pôs veria o IP e o
 * browser de quem lê a mensagem.
 */
const PREFIXO_CAMINHO = '/storage/v1/object/public/forum-anexos/'

export function urlImagemPermitida(url: string | null | undefined): boolean {
  if (!url) return false
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return false
  try {
    const alvo = new URL(url)
    const origem = new URL(base)
    return alvo.protocol === 'https:' && alvo.host === origem.host && alvo.pathname.startsWith(PREFIXO_CAMINHO)
  } catch {
    return false
  }
}
