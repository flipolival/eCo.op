import { expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

export const IDIOMAS = ['pt', 'en', 'es'] as const
export type Idioma = (typeof IDIOMAS)[number]

// Todas as chaves de tradução definidas em lib/i18n.tsx.
const CHAVES_I18N = new Set(
  [...fs.readFileSync(path.join(__dirname, '..', 'lib', 'i18n.tsx'), 'utf8').matchAll(/^ {2}'([^']+)':/gm)].map(
    (m) => m[1]
  )
)

/** Define o idioma antes de a página carregar (a app guarda-o em localStorage). */
export async function definirIdioma(page: Page, idioma: Idioma) {
  await page.addInitScript((i) => {
    try {
      window.localStorage.setItem('eco-op-idioma', i)
    } catch {
      /* ignorar */
    }
  }, idioma)
}

/** Abre uma página e devolve os erros de JavaScript não tratados que ocorreram. */
export async function abrir(page: Page, caminho: string): Promise<string[]> {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  const resposta = await page.goto(caminho)
  expect(resposta?.status(), `${caminho} respondeu com erro`).toBeLessThan(400)
  await page.waitForLoadState('load')
  return erros
}

/** Falha se algum texto visível for uma chave de tradução crua (ex.: "coop.tornarAdmin"). */
export async function semChavesCruas(page: Page, caminho = '') {
  // Algumas páginas redirecionam ou recarregam no cliente logo após o load (ex.: /comunidades).
  // Espera que a rede acalme e, se a página ainda navegar durante a leitura, repete.
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
  let texto = ''
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      texto = await page.evaluate(() => document.body.innerText)
      break
    } catch (e) {
      const navegou = e instanceof Error && /Execution context was destroyed|navigation/i.test(e.message)
      if (!navegou || tentativa === 2) throw e
      await page.waitForLoadState('load')
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
    }
  }
  const cruas = texto
    .split(/\s+/)
    .map((p) => p.replace(/[.,;:!?()"]+$/, ''))
    .filter((p) => CHAVES_I18N.has(p))
  expect(cruas, `Chaves de tradução cruas visíveis em ${caminho}`).toEqual([])
}

export async function semErroDeAplicacao(page: Page) {
  // Algumas páginas redirecionam ou recarregam no cliente logo após o load (ex.: /comunidades).
  // Espera que a rede acalme e, se a página ainda navegar durante a leitura, repete.
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
  let texto = ''
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      texto = await page.evaluate(() => document.body.innerText)
      break
    } catch (e) {
      const navegou = e instanceof Error && /Execution context was destroyed|navigation/i.test(e.message)
      if (!navegou || tentativa === 2) throw e
      await page.waitForLoadState('load')
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {})
    }
  }
  expect(texto).not.toMatch(/Application error|Internal Server Error/)
}

/** Inicia sessão com uma conta de teste. */
export async function entrar(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('input[type="email"]').fill(email)
  await page.locator('input[type="password"]').fill(password)
  await page.locator('form button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 })
}
