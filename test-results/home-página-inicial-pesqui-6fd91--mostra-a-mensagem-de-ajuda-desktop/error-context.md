# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home.spec.ts >> página inicial >> pesquisa sem correspondência mostra a mensagem de ajuda
- Location: e2e\home.spec.ts:36:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('.home-pesquisa input[type="text"]')

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [active]:
    - generic [ref=e4]:
      - generic [ref=e5]:
        - navigation [ref=e7]:
          - button [disabled] [ref=e8]:
            - img "previous" [ref=e9]
          - generic [ref=e11]:
            - generic [ref=e12]: 1/
            - generic [ref=e13]: "1"
          - button [disabled] [ref=e14]:
            - img "next" [ref=e15]
        - generic [ref=e18]:
          - generic "Latest available version is detected (16.4.6)." [ref=e21]: Next.js 16.4.6
          - generic [ref=e22]: Turbopack
      - dialog "Runtime Error" [ref=e24]:
        - generic [ref=e27]:
          - generic [ref=e29]:
            - generic [ref=e30]:
              - generic [ref=e31]: Runtime Error
              - generic [ref=e33]:
                - button "Copy Error Info" [ref=e34] [cursor=pointer]
                - button "No related documentation found" [disabled] [ref=e37]
                - button "Attach Node.js inspector" [ref=e40] [cursor=pointer]
            - generic [ref=e50]:
              - text: "@supabase/ssr: Your project's URL and API key are required to create a Supabase client! Check your Supabase project's API settings to find these values"
              - link "https://supabase.com/dashboard/project/_/settings/api" [ref=e51] [cursor=pointer]:
                - /url: https://supabase.com/dashboard/project/_/settings/api
          - generic [ref=e52]:
            - generic [ref=e53]:
              - paragraph [ref=e55]:
                - generic [ref=e61]: lib/supabase.ts (4:29) @ createClient
                - button "Open in editor" [ref=e62] [cursor=pointer]
              - generic [ref=e66]:
                - generic [ref=e67]: 2 |
                - generic [ref=e68]: "3 | export function createClient() {"
                - generic [ref=e69]: "> 4 | return createBrowserClient("
                - generic [ref=e70]: "| ^"
                - generic [ref=e71]: 5 | process.env.NEXT_PUBLIC_SUPABASE_URL!,
                - generic [ref=e72]: 6 | process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
                - generic [ref=e73]: 7 | )
            - generic [ref=e74]:
              - generic [ref=e75]:
                - paragraph [ref=e76]:
                  - text: Call Stack
                  - generic [ref=e77]: "52"
                - button "Show 49 ignore-listed frame(s)" [ref=e78] [cursor=pointer]
              - generic [ref=e81]:
                - generic [ref=e82]:
                  - text: createClient
                  - button "Open createClient in editor" [ref=e83] [cursor=pointer]
                - text: lib/supabase.ts (4:29)
              - generic [ref=e86]:
                - generic [ref=e87]:
                  - text: RegistoServiceWorker.useEffect
                  - button "Open RegistoServiceWorker.useEffect in editor" [ref=e88] [cursor=pointer]
                - text: components/RegistoServiceWorker.tsx (47:34)
              - generic [ref=e91]:
                - generic [ref=e92]:
                  - text: RootLayout
                  - button "Open RootLayout in editor" [ref=e93] [cursor=pointer]
                - text: app\layout.tsx (55:11)
    - generic [ref=e100] [cursor=pointer]:
      - button "Open Next.js Dev Tools" [ref=e101]
      - generic [ref=e105]:
        - button "Open issues overlay" [ref=e106]:
          - generic [ref=e107]:
            - generic [aria-hidden] [ref=e108]: "0"
            - generic [ref=e109]: "1"
          - generic [ref=e110]: Issue
        - button "Collapse issues badge" [ref=e111]
  - generic [ref=e115]:
    - heading "This page couldn’t load" [level=1] [ref=e118]
    - paragraph [ref=e119]: Reload to try again, or go back.
    - generic [ref=e120]:
      - button "Reload" [ref=e122] [cursor=pointer]
      - button "Back" [ref=e123] [cursor=pointer]
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test'
  2  | 
  3  | const SECCOES = ['/produtos', '/banco-servicos', '/biblioteca', '/cadeia-circular', '/ajudadas', '/forum']
  4  | 
  5  | test.describe('página inicial', () => {
  6  |   test('mostra as seis secções com as ligações certas', async ({ page }) => {
  7  |     await page.goto('/')
  8  |     const cartoes = page.locator('.home-seccoes .secao-card')
  9  |     await expect(cartoes).toHaveCount(6)
  10 |     const hrefs = await cartoes.evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  11 |     expect(hrefs).toEqual(SECCOES)
  12 |   })
  13 | 
  14 |   test('cada secção abre a página certa', async ({ page }) => {
  15 |     for (const href of SECCOES) {
  16 |       await page.goto('/')
  17 |       await page.locator(`.home-seccoes .secao-card[href="${href}"]`).click()
  18 |       await expect(page).toHaveURL(new RegExp(`${href}(\\?|$|/)`))
  19 |     }
  20 |   })
  21 | 
  22 |   test('pesquisa "berbequim" leva à Biblioteca de Coisas', async ({ page }) => {
  23 |     await page.goto('/')
  24 |     await page.locator('.home-pesquisa input[type="text"]').fill('berbequim')
  25 |     await page.locator('.home-pesquisa button[type="submit"]').click()
  26 |     await expect(page).toHaveURL(/\/biblioteca/)
  27 |   })
  28 | 
  29 |   test('pesquisa "mel" leva ao Mercado com o termo no endereço', async ({ page }) => {
  30 |     await page.goto('/')
  31 |     await page.locator('.home-pesquisa input[type="text"]').fill('mel')
  32 |     await page.locator('.home-pesquisa button[type="submit"]').click()
  33 |     await expect(page).toHaveURL(/\/produtos/)
  34 |   })
  35 | 
  36 |   test('pesquisa sem correspondência mostra a mensagem de ajuda', async ({ page }) => {
  37 |     await page.goto('/')
> 38 |     await page.locator('.home-pesquisa input[type="text"]').fill('xqzwvkj')
     |                                                             ^ Error: locator.fill: Test timeout of 30000ms exceeded.
  39 |     await page.locator('.home-pesquisa button[type="submit"]').click()
  40 |     await expect(page.locator('.home-pesquisa .form-mensagem')).toBeVisible()
  41 |     await expect(page).toHaveURL(/\/$/)
  42 |   })
  43 | 
  44 |   test('não há scroll horizontal', async ({ page }) => {
  45 |     await page.goto('/')
  46 |     const largura = await page.evaluate(() => ({
  47 |       conteudo: document.documentElement.scrollWidth,
  48 |       janela: window.innerWidth,
  49 |     }))
  50 |     expect(largura.conteudo).toBeLessThanOrEqual(largura.janela + 1)
  51 |   })
  52 | 
  53 |   test('"O que é a eCo.op": título, texto, botão e foto com texto alternativo', async ({ page }) => {
  54 |     await page.goto('/')
  55 |     const sobre = page.locator('.home-sobre')
  56 |     await expect(sobre.locator('h2')).toBeVisible()
  57 |     await expect(sobre.locator('a[href="/sobre"]')).toBeVisible()
  58 |     const foto = sobre.locator('img')
  59 |     await expect(foto).toBeVisible()
  60 |     await expect(foto).toHaveAttribute('src', /foto-inicio\.jpg/)
  61 |     const alt = await foto.getAttribute('alt')
  62 |     expect(alt && alt.length > 10 && !/^home\./.test(alt)).toBeTruthy()
  63 |     // a imagem tem de carregar mesmo (não ficar quebrada)
  64 |     await foto.scrollIntoViewIfNeeded()
  65 |     await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  66 |   })
  67 | 
  68 |   test('em ecrã grande, o texto fica à esquerda e a foto à direita', async ({ page, isMobile }) => {
  69 |     test.skip(isMobile, 'só faz sentido em ecrã largo')
  70 |     await page.goto('/')
  71 |     const texto = await page.locator('.home-sobre h2').boundingBox()
  72 |     const foto = await page.locator('.home-sobre img').boundingBox()
  73 |     expect(texto && foto).toBeTruthy()
  74 |     expect(foto!.x).toBeGreaterThan(texto!.x + 100) // foto à direita
  75 |     // alinhadas na vertical: as caixas sobrepõem-se
  76 |     const sobrepoe = foto!.y < texto!.y + 400 && foto!.y + foto!.height > texto!.y
  77 |     expect(sobrepoe).toBeTruthy()
  78 |   })
  79 | })
  80 | 
  81 | test.describe('cartões das secções em telemóvel', () => {
  82 |   test.use({ viewport: { width: 390, height: 844 } })
  83 | 
  84 |   test('o espaço entre o símbolo e o título é igual em todos os cartões', async ({ page }) => {
  85 |     await page.goto('/')
  86 |     const espacos = await page.$$eval('.home-seccoes .secao-card h3', (titulos) =>
  87 |       titulos.map((h) => {
  88 |         const icone = h.querySelector('.secao-card-icone')!.getBoundingClientRect()
  89 |         const no = [...h.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim())!
  90 |         const r = document.createRange()
  91 |         r.selectNodeContents(no)
  92 |         return r.getClientRects()[0].left - icone.right
  93 |       })
  94 |     )
  95 |     expect(espacos).toHaveLength(6)
  96 |     expect(Math.max(...espacos) - Math.min(...espacos)).toBeLessThan(1.5)
  97 |   })
  98 | })
  99 | 
```