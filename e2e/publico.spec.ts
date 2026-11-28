import { test } from '@playwright/test'
import { IDIOMAS, abrir, definirIdioma, semChavesCruas, semErroDeAplicacao } from './helpers'

// Páginas que qualquer visitante pode abrir, sem iniciar sessão.
const PAGINAS_PUBLICAS = [
  '/',
  '/login',
  '/registo',
  '/recuperar-password',
  '/sobre',
  '/como-funciona',
  '/contacto',
  '/produtos',
  '/banco-servicos',
  '/biblioteca',
  '/cadeia-circular',
  '/ajudadas',
  '/forum',
  '/cooperativas',
  '/comunidades',
  '/negocio',
  '/produtores/mapa',
]

for (const idioma of IDIOMAS) {
  test.describe(`páginas públicas em ${idioma.toUpperCase()}`, () => {
    for (const caminho of PAGINAS_PUBLICAS) {
      test(`${caminho} abre sem erros nem chaves cruas`, async ({ page }) => {
        await definirIdioma(page, idioma)
        const erros = await abrir(page, caminho)
        await semErroDeAplicacao(page)
        await semChavesCruas(page, caminho)
        test.expect(erros, `Erros de JavaScript em ${caminho}`).toEqual([])
      })
    }
  })
}
