import { NextResponse } from 'next/server'

/** Resposta de erro para as rotas /api: regista o detalhe (mensagem, code, details, hint)
 *  no servidor e devolve ao cliente apenas uma mensagem genérica, para não expor
 *  nomes de tabelas, colunas, constraints ou políticas do Postgres. */
export function erroServidor(
  contexto: string,
  erro: unknown,
  mensagem = 'Ocorreu um erro. Tenta novamente.',
  status = 500,
  extra: Record<string, unknown> = {}
) {
  console.error(`[${contexto}]`, erro)
  return NextResponse.json({ ...extra, error: mensagem }, { status })
}
