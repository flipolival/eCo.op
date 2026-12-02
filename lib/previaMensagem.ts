/**
 * Texto curto de uma mensagem para mostrar numa notificação: as imagens
 * coladas (`![nome](url)`) passam a um ícone, o espaço em excesso desaparece
 * e o resultado é cortado. Sem texto, descreve o anexo.
 */
export function previaMensagem(conteudo: string | null | undefined, anexoNome?: string | null, max = 200): string {
  const texto = (conteudo || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '📷')
    .replace(/\s+/g, ' ')
    .trim()
  if (texto) return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto
  return anexoNome ? `Enviou um anexo: ${anexoNome}` : 'Enviou uma imagem'
}
