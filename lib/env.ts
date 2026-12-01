/**
 * Lê uma variável de ambiente do servidor, tirando espaços, quebras de linha
 * e aspas a mais — erros comuns ao colar o valor no Vercel (ou ao importar um
 * ficheiro .env com fins de linha do Windows).
 */
export function lerEnv(nome: string): string | undefined {
  const bruto = process.env[nome]
  if (bruto === undefined) return undefined
  const limpo = bruto.trim().replace(/^["']|["']$/g, '').trim()
  return limpo || undefined
}

/**
 * Descreve uma variável para os registos SEM revelar o valor: só diz se está
 * definida, o comprimento e se tinha espaços/aspas/quebras de linha a mais.
 */
export function descreverEnv(nome: string): string {
  const bruto = process.env[nome]
  if (bruto === undefined) return `${nome}: não definida`
  const limpo = lerEnv(nome)
  const extra = limpo !== bruto ? ' (tinha espaços, aspas ou quebras de linha a mais)' : ''
  return `${nome}: comprimento ${limpo?.length ?? 0}${extra}`
}
