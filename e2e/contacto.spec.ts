import { expect, test } from '@playwright/test'

// Estes testes NUNCA enviam emails reais: o formulário é testado com a API
// simulada (page.route) e os testes diretos à API só usam pedidos que
// terminam antes do envio (dados inválidos e a armadilha anti-robôs).
// O envio real e o limite de pedidos verificam-se à mão (ver e2e/LEIA-ME.md).

async function preencher(page: import('@playwright/test').Page) {
  await page.locator('form input[type="text"]').first().fill('Pessoa de Teste')
  await page.locator('form input[type="email"]').fill('teste@example.com')
  await page.locator('form textarea').fill('Mensagem de teste automático.')
}

test.describe('formulário de contacto', () => {
  test('envia os dados certos e mostra a confirmação', async ({ page }) => {
    await page.route('**/api/contacto', (rota) =>
      rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ enviado: true }) })
    )
    await page.goto('/contacto')
    await preencher(page)

    const [pedido] = await Promise.all([
      page.waitForRequest('**/api/contacto'),
      page.locator('form button[type="submit"]').click(),
    ])

    const corpo = pedido.postDataJSON()
    expect(corpo.nome).toBe('Pessoa de Teste')
    expect(corpo.email).toBe('teste@example.com')
    expect(corpo.mensagem).toBe('Mensagem de teste automático.')
    expect(corpo.website).toBe('') // a armadilha para robôs vai vazia

    await expect(page.locator('.form-mensagem')).toBeVisible()
    await expect(page.locator('form')).toHaveCount(0)
  })

  test('com "demasiados pedidos" (429) mostra erro e mantém o formulário', async ({ page }) => {
    await page.route('**/api/contacto', (rota) =>
      rota.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Demasiados pedidos. Tenta outra vez daqui a pouco.' }),
      })
    )
    await page.goto('/contacto')
    await preencher(page)
    await page.locator('form button[type="submit"]').click()

    await expect(page.locator('.form-mensagem--erro')).toBeVisible()
    await expect(page.locator('form')).toHaveCount(1)
  })
})

test.describe('API /api/contacto (sem enviar emails)', () => {
  test('dados inválidos são recusados com 400', async ({ request }) => {
    const resposta = await request.post('/api/contacto', {
      data: { nome: '', email: 'isto-nao-e-um-email', mensagem: '' },
    })
    expect(resposta.status()).toBe(400)
    expect((await resposta.json()).enviado).toBe(false)
  })

  test('a armadilha anti-robôs finge sucesso sem enviar nada', async ({ request }) => {
    const resposta = await request.post('/api/contacto', {
      data: { nome: 'Robô', email: 'robo@example.com', mensagem: 'spam', website: 'http://spam.example' },
    })
    expect(resposta.status()).toBe(200)
    expect((await resposta.json()).enviado).toBe(true)
  })
})
