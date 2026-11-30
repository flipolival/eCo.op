import { test, expect, Page } from '@playwright/test'

const PRODUTO_ID = '00000000-0000-4000-8000-0000000000a2'
const TOPICO_ID = '00000000-0000-4000-8000-0000000000a3'

const CASOS = [
  { nome: 'produto', caminho: `/produtos/${PRODUTO_ID}`, texto: 'Mel E2E' },
  { nome: 'tópico do fórum', caminho: `/forum/${TOPICO_ID}`, texto: 'Topico E2E' },
]

function vigiar(page: Page) {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(`JS: ${e.message}`))
  page.on('console', (m) => {
    const t = m.text()
    if (m.type() === 'error' && !/favicon|Failed to load resource.*(404)/i.test(t)) erros.push(`console: ${t}`)
    if (/Chave de tradu[cç][aã]o em falta/i.test(t)) erros.push(`i18n: ${t}`)
  })
  return erros
}

test.describe('páginas de detalhe com dados', () => {
  for (const caso of CASOS) {
    test(`${caso.nome} abre sem erros nem chaves cruas e mostra o conteúdo`, async ({ page }) => {
      const erros = vigiar(page)
      const resposta = await page.goto(caso.caminho)
      expect(resposta?.status(), `estado HTTP de ${caso.caminho}`).toBeLessThan(400)

      await expect(page.getByText(caso.texto, { exact: false }).first()).toBeVisible({ timeout: 15_000 })

      const corpo = await page.locator('body').innerText()
      expect(corpo, 'chaves de tradução cruas no ecrã').not.toMatch(/\b[a-z]+\.[a-z]+\.[A-Za-z]+\b/)

      expect(erros, erros.join('\n')).toEqual([])
    })
  }
})
