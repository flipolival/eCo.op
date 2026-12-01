import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000'
const contraSiteReal = !!process.env.E2E_BASE_URL

// Contra o site publicado, os pedidos em rajada do mesmo IP podem ser bloqueados
// pela proteção da Vercel (403). Por isso corre em série e, se definires
// E2E_TOKEN, envia-o no cabeçalho x-e2e-token: cria na Vercel (Firewall → Custom
// Rules) uma regra "Se x-e2e-token = <valor> → Bypass" para estes testes passarem.
const cabecalhosExtra: Record<string, string> = process.env.E2E_TOKEN ? { 'x-e2e-token': process.env.E2E_TOKEN } : {}

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: !contraSiteReal,
  workers: contraSiteReal ? 1 : undefined,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    extraHTTPHeaders: cabecalhosExtra,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  // Arranca a app sozinho (a menos que já esteja a correr), por omissão com o
  // build de produção: mais rápido e mais parecido com o site real. Para usar o
  // servidor de desenvolvimento: E2E_DEV=1 npx playwright test
  // Para testar um site já publicado: E2E_BASE_URL=https://... npx playwright test
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: process.env.E2E_DEV ? 'npm run dev' : 'npm run build && npm run start',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: process.env.E2E_DEV ? 120_000 : 300_000,
      },
})
