/**
 * Ramos do setor cooperativo (Código Cooperativo português, Lei n.º 119/2015,
 * artigo 4.º). O "slug" é o que fica guardado na base de dados
 * (cooperativas.ramos / cooperativa_registos.ramos); o texto de cada ramo
 * está em lib/i18n.tsx, na chave `ramo.<slug>`.
 */
export const RAMOS_COOPERATIVA = [
  'agricola',
  'artesanato',
  'comercializacao',
  'consumo',
  'credito',
  'cultura',
  'ensino',
  'habitacao-construcao',
  'pescas',
  'producao-operaria',
  'servicos',
  'solidariedade-social',
] as const

export type RamoCooperativa = (typeof RAMOS_COOPERATIVA)[number]

/** Mantém só slugs válidos, sem repetições e pela ordem do Código. */
export function normalizarRamos(valor: unknown): RamoCooperativa[] {
  if (!Array.isArray(valor)) return []
  const escolhidos = new Set(valor.map(String))
  return RAMOS_COOPERATIVA.filter((r) => escolhidos.has(r))
}
