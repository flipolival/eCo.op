/**
 * Lê o corpo JSON de um pedido sem nunca lançar. Corpo ausente, JSON inválido
 * ou um valor que não seja um objeto (null, número, texto, lista) dão `{}`,
 * por isso a desestruturação funciona e a validação de cada campo na rota
 * responde 400 em vez de rebentar com 500.
 *
 * Nas rotas protegidas, chama-a DEPOIS de confirmar a sessão/permissões:
 * quem não está autorizado não deve ver o corpo sequer a ser processado.
 */
export async function lerCorpoJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const corpo: unknown = await request.json()
    if (corpo && typeof corpo === 'object' && !Array.isArray(corpo)) return corpo as Record<string, unknown>
  } catch {
    // corpo vazio ou JSON inválido
  }
  return {}
}
