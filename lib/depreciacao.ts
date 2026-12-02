export const TAXA_DEPRECIACAO_DIARIA = 0.01 // 1% ao dia

/** Fração do valor perdida ao fim de `diasSemUso` dias: 1 - (1 - taxa)^dias. */
export function percentagemPerdida(diasSemUso: number, taxa: number = TAXA_DEPRECIACAO_DIARIA): number {
  return 1 - Math.pow(1 - taxa, diasSemUso)
}
