import { test, expect } from '@playwright/test'

// Garante que os mapas usam o Leaflet servido pelo próprio site (public/leaflet/)
// e que a CSP não bloqueia nada. O helper `abrir` só vê `pageerror`; uma violação
// de CSP ou um ficheiro em falta aparecem como erro de consola / pedido falhado.
const MAPAS = ['/produtores/mapa', '/cadeia-circular/mapa']

for (const caminho of MAPAS) {
  test(`${caminho}: Leaflet local, sem unpkg e sem violações de CSP`, async ({ page }) => {
    const erros: string[] = []
    const externos: string[] = []
    const falhados: string[] = []

    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security Policy|leaflet/i.test(m.text())) erros.push(m.text())
    })
    page.on('request', (r) => {
      if (r.url().includes('unpkg.com')) externos.push(r.url())
    })
    page.on('response', (r) => {
      if (r.url().includes('/leaflet/') && r.status() >= 400) falhados.push(`${r.status()} ${r.url()}`)
    })

    const resposta = await page.goto(caminho)
    expect(resposta?.status(), `${caminho} respondeu com erro`).toBeLessThan(400)

    await expect(page.locator('.leaflet-container')).toBeVisible({ timeout: 15_000 })

    expect(externos, 'pedidos a unpkg.com').toEqual([])
    expect(falhados, 'ficheiros de /leaflet/ em falta (corre npm install)').toEqual([])
    expect(erros, 'erros de CSP / Leaflet na consola').toEqual([])
  })
}

test('cabeçalho CSP não permite unpkg.com', async ({ request }) => {
  const r = await request.get('/')
  const csp = r.headers()['content-security-policy'] || ''
  expect(csp).toContain("default-src 'self'")
  expect(csp).not.toContain('unpkg.com')
})
