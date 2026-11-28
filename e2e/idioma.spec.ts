import { expect, test } from '@playwright/test'

test.describe('mudança de idioma', () => {
  test('PT → ES → EN, e a escolha fica guardada ao recarregar', async ({ page }) => {
    await page.goto('/')
    const titulo = page.locator('.home-pesquisa h2')
    await expect(titulo).toHaveText('De que precisas?')

    const rodape = page.locator('footer')
    await rodape.getByRole('button', { name: 'ES', exact: true }).click()
    await expect(titulo).toHaveText('¿Qué necesitas?')
    expect(await page.evaluate(() => localStorage.getItem('eco-op-idioma'))).toBe('es')

    await page.reload()
    await expect(page.locator('.home-pesquisa h2')).toHaveText('¿Qué necesitas?')

    await page.locator('footer').getByRole('button', { name: 'EN', exact: true }).click()
    await expect(page.locator('.home-pesquisa h2')).toHaveText('What do you need?')

    await page.locator('footer').getByRole('button', { name: 'PT', exact: true }).click()
    await expect(page.locator('.home-pesquisa h2')).toHaveText('De que precisas?')
  })
})
