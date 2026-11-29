import { expect, test } from '@playwright/test'

test.describe('cabeçalho', () => {
  test('sem sessão iniciada não há botão "Criar conta" no cabeçalho', async ({ page }) => {
    await page.goto('/')
    // O NavMenu so decide o que mostrar depois de verificar a sessao; o divisor aparece nesse momento.
    await page.locator('nav .nav-divisor').waitFor({ state: 'attached' })
    await expect(page.locator('.nav-criar-conta')).toHaveCount(0)
  })
})

test.describe('página de login', () => {
  test('"Entrar" e "Criar conta" ficam lado a lado, com o mesmo tamanho', async ({ page }) => {
    await page.goto('/login')
    const entrar = await page.locator('form button[type="submit"]').boundingBox()
    const criar = await page.locator('.form-botoes-lado-a-lado a').boundingBox()
    expect(entrar && criar).toBeTruthy()
    expect(Math.abs(entrar!.width - criar!.width)).toBeLessThan(1.5)
    expect(Math.abs(entrar!.height - criar!.height)).toBeLessThan(1.5)
    expect(Math.abs(entrar!.y - criar!.y)).toBeLessThan(1.5)
    expect(criar!.x).toBeGreaterThan(entrar!.x)
  })

  test('"Criar conta" leva ao registo', async ({ page }) => {
    await page.goto('/login')
    await page.locator('.form-botoes-lado-a-lado a').click()
    await expect(page).toHaveURL(/\/registo/)
  })

  test('"Criar conta" mantém o destino pedido (?next=)', async ({ page }) => {
    await page.goto('/login?next=/produtos/novo')
    const criar = page.locator('.form-botoes-lado-a-lado a')
    // o destino so e lido no browser depois de a pagina carregar, por isso espera
    await expect(criar).toHaveAttribute('href', /\/registo\?next=/)
    const href = await criar.getAttribute('href')
    expect(decodeURIComponent(href!)).toContain('/produtos/novo')
  })

  test('credenciais inválidas mostram uma mensagem de erro', async ({ page }) => {
    await page.goto('/login')
    await page.locator('input[type="email"]').fill('nao-existe@exemplo.invalid')
    await page.locator('input[type="password"]').fill('password-errada-123')
    await page.locator('form button[type="submit"]').click()
    await expect(page.locator('.form-mensagem--erro')).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/login/)
  })

  test('campos vazios não submetem o formulário', async ({ page }) => {
    await page.goto('/login')
    await page.locator('form button[type="submit"]').click()
    await expect(page).toHaveURL(/\/login/)
    const invalido = await page.locator('input[type="email"]').evaluate((i: HTMLInputElement) => i.validity.valueMissing)
    expect(invalido).toBe(true)
  })

  test('"Esqueci a palavra-passe" abre a recuperação', async ({ page }) => {
    await page.goto('/login')
    await page.locator('a[href="/recuperar-password"]').click()
    await expect(page).toHaveURL(/\/recuperar-password/)
    await expect(page.locator('input[type="email"]')).toBeVisible()
  })
})

test.describe('página de registo', () => {
  test('campos obrigatórios impedem o envio vazio', async ({ page }) => {
    await page.goto('/registo')
    await page.locator('form button[type="submit"]').click()
    await expect(page).toHaveURL(/\/registo/)
    const emFalta = await page.locator('form :invalid').count()
    expect(emFalta).toBeGreaterThan(0)
  })

  test('mostra o campo do nome do negócio só quando se escolhe "produtor"', async ({ page }) => {
    await page.goto('/registo')
    const antes = await page.locator('form input').count()
    await page.locator('form select').selectOption('produtor')
    const depois = await page.locator('form input').count()
    expect(depois).toBeGreaterThan(antes)
    await page.locator('form select').selectOption('consumidor')
    expect(await page.locator('form input').count()).toBe(antes)
  })

  test('a opção "negócio" está desativada (em breve)', async ({ page }) => {
    await page.goto('/registo')
    await expect(page.locator('form select option[value="negocio"]')).toBeDisabled()
  })
})
