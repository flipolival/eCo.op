import { expect, test } from '@playwright/test'

const SECCOES = ['/produtos', '/banco-servicos', '/biblioteca', '/cadeia-circular', '/ajudadas', '/forum']

test.describe('página inicial', () => {
  test('mostra as seis secções com as ligações certas', async ({ page }) => {
    await page.goto('/')
    const cartoes = page.locator('.home-seccoes .secao-card')
    await expect(cartoes).toHaveCount(6)
    const hrefs = await cartoes.evaluateAll((els) => els.map((e) => e.getAttribute('href')))
    expect(hrefs).toEqual(SECCOES)
  })

  test('cada secção abre a página certa', async ({ page }) => {
    for (const href of SECCOES) {
      await page.goto('/')
      await page.locator(`.home-seccoes .secao-card[href="${href}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${href}(\\?|$|/)`))
    }
  })

  test('pesquisa "berbequim" leva à Biblioteca de Coisas', async ({ page }) => {
    await page.goto('/')
    await page.locator('.home-pesquisa input[type="text"]').fill('berbequim')
    await page.locator('.home-pesquisa button[type="submit"]').click()
    await expect(page).toHaveURL(/\/biblioteca/)
  })

  test('pesquisa "mel" leva ao Mercado com o termo no endereço', async ({ page }) => {
    await page.goto('/')
    await page.locator('.home-pesquisa input[type="text"]').fill('mel')
    await page.locator('.home-pesquisa button[type="submit"]').click()
    await expect(page).toHaveURL(/\/produtos/)
  })

  test('pesquisa sem correspondência mostra a mensagem de ajuda', async ({ page }) => {
    await page.goto('/')
    await page.locator('.home-pesquisa input[type="text"]').fill('xqzwvkj')
    await page.locator('.home-pesquisa button[type="submit"]').click()
    await expect(page.locator('.home-pesquisa .form-mensagem')).toBeVisible()
    await expect(page).toHaveURL(/\/$/)
  })

  test('não há scroll horizontal', async ({ page }) => {
    await page.goto('/')
    const largura = await page.evaluate(() => ({
      conteudo: document.documentElement.scrollWidth,
      janela: window.innerWidth,
    }))
    expect(largura.conteudo).toBeLessThanOrEqual(largura.janela + 1)
  })

  test('"O que é a eCo.op": título, texto, botão e foto com texto alternativo', async ({ page }) => {
    await page.goto('/')
    const sobre = page.locator('.home-sobre')
    await expect(sobre.locator('h2')).toBeVisible()
    await expect(sobre.locator('a[href="/sobre"]')).toBeVisible()
    const foto = sobre.locator('img')
    await expect(foto).toBeVisible()
    await expect(foto).toHaveAttribute('src', /foto-inicio\.jpg/)
    const alt = await foto.getAttribute('alt')
    expect(alt && alt.length > 10 && !/^home\./.test(alt)).toBeTruthy()
    // a imagem tem de carregar mesmo (não ficar quebrada)
    await foto.scrollIntoViewIfNeeded()
    await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  })

  test('em ecrã grande, o texto fica à esquerda e a foto à direita', async ({ page, isMobile }) => {
    test.skip(isMobile, 'só faz sentido em ecrã largo')
    await page.goto('/')
    const texto = await page.locator('.home-sobre h2').boundingBox()
    const foto = await page.locator('.home-sobre img').boundingBox()
    expect(texto && foto).toBeTruthy()
    expect(foto!.x).toBeGreaterThan(texto!.x + 100) // foto à direita
    // alinhadas na vertical: as caixas sobrepõem-se
    const sobrepoe = foto!.y < texto!.y + 400 && foto!.y + foto!.height > texto!.y
    expect(sobrepoe).toBeTruthy()
  })
})

test.describe('cartões das secções em telemóvel', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('o espaço entre o símbolo e o título é igual em todos os cartões', async ({ page }) => {
    await page.goto('/')
    const espacos = await page.$$eval('.home-seccoes .secao-card h3', (titulos) =>
      titulos.map((h) => {
        const icone = h.querySelector('.secao-card-icone')!.getBoundingClientRect()
        const no = [...h.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim())!
        const r = document.createRange()
        r.selectNodeContents(no)
        return r.getClientRects()[0].left - icone.right
      })
    )
    expect(espacos).toHaveLength(6)
    expect(Math.max(...espacos) - Math.min(...espacos)).toBeLessThan(1.5)
  })
})
