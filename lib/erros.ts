/** Extrai a mensagem de um erro apanhado num catch (que é `unknown`).
 *  Aceita Error, strings e objetos com `message` (ex.: erros do Supabase, que não são `Error`). */
export function mensagemDeErro(erro: unknown, porOmissao = 'Erro inesperado.'): string {
  if (erro instanceof Error && erro.message) return erro.message
  if (typeof erro === 'string' && erro) return erro
  if (typeof erro === 'object' && erro !== null && 'message' in erro) {
    const mensagem = (erro as { message?: unknown }).message
    if (typeof mensagem === 'string' && mensagem) return mensagem
  }
  return porOmissao
}
