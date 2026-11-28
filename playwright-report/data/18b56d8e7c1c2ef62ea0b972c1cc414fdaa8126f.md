# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: home.spec.ts >> página inicial >> em ecrã grande, o texto fica à esquerda e a foto à direita
- Location: e2e\home.spec.ts:68:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.boundingBox: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('.home-sobre img')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e3]:
    - link [ref=e4] [cursor=pointer]:
      - /url: /
      - img "Logo eCo.op" [ref=e5]
    - button "Abrir menu" [ref=e6] [cursor=pointer]: ☰
    - generic [ref=e7]:
      - link "Criar conta" [ref=e8] [cursor=pointer]:
        - /url: /registo
      - link "Entrar" [ref=e9] [cursor=pointer]:
        - /url: /login
  - main [ref=e13]:
    - generic [ref=e14]:
      - heading "A economia ao serviço da comunidade." [level=1] [ref=e15]
      - paragraph [ref=e16]: A eCo.op junta, num só sítio, um mercado de produtores e prestadores locais, um sistema de partilha de bens e serviços, uma rede de entreajuda e — porque "nada se perde, tudo se transforma" — um roteiro para a contínua reciclagem de materiais.
    - generic [ref=e17]:
      - heading "Explora as secções" [level=2] [ref=e18]
      - generic [ref=e19]:
        - link [ref=e20] [cursor=pointer]:
          - /url: /produtos
          - heading "Mercado" [level=3] [ref=e21]
        - link [ref=e27] [cursor=pointer]:
          - /url: /banco-servicos
          - heading "Banco de Serviços" [level=3] [ref=e28]
        - link [ref=e33] [cursor=pointer]:
          - /url: /biblioteca
          - heading "Biblioteca de Coisas" [level=3] [ref=e34]
        - link [ref=e39] [cursor=pointer]:
          - /url: /cadeia-circular
          - heading "Roteiro de Materiais" [level=3] [ref=e40]
        - link [ref=e49] [cursor=pointer]:
          - /url: /ajudadas
          - heading "Ajudadas" [level=3] [ref=e50]
        - link [ref=e55] [cursor=pointer]:
          - /url: /forum
          - heading "Fórum" [level=3] [ref=e56]
    - generic [ref=e60]:
      - heading "De que precisas?" [level=2] [ref=e61]
      - generic [ref=e62]:
        - 'textbox "Ex: roçadora, mel, massagem, etc." [ref=e63]'
        - button "Procurar" [ref=e64] [cursor=pointer]
    - generic [ref=e65]:
      - heading "O que é a eCo.op" [level=2] [ref=e66]
      - paragraph [ref=e67]: A eCo.op (Economia Cooperativa) é uma plataforma para comunidades que querem organizar-se de forma mais justa, dependendo cada vez menos dos mercados capitalistas e reforçando laços de proximidade, solidariedade e apoio mútuo. Permite comprar e vender sem intermediários, investir o nosso tempo a ajudar outras pessoas, emprestar e pedir emprestado, e dar um destino útil a materiais que de outra forma seriam desperdiçados.
      - link "Saber mais" [ref=e68] [cursor=pointer]:
        - /url: /sobre
  - contentinfo [ref=e69]:
    - generic [ref=e70]:
      - generic [ref=e71]:
        - strong [ref=e72]: Explorar
        - link "Mercado" [ref=e73] [cursor=pointer]:
          - /url: /produtos
        - link "Banco de Serviços" [ref=e74] [cursor=pointer]:
          - /url: /banco-servicos
        - link "Biblioteca de Coisas" [ref=e75] [cursor=pointer]:
          - /url: /biblioteca
        - link "Roteiro de Materiais" [ref=e76] [cursor=pointer]:
          - /url: /cadeia-circular
        - link "Ajudadas" [ref=e77] [cursor=pointer]:
          - /url: /ajudadas
      - link [ref=e78] [cursor=pointer]:
        - /url: /
        - img "Logo eCo.op" [ref=e79]
      - generic [ref=e80]:
        - strong [ref=e81]: Comunidade
        - link "Fórum" [ref=e82] [cursor=pointer]:
          - /url: /forum
        - link "Como funciona" [ref=e83] [cursor=pointer]:
          - /url: /como-funciona
        - link "T'inspirar" [ref=e84] [cursor=pointer]:
          - /url: https://tinspirar.org
        - link "Cooperativas registadas" [ref=e85] [cursor=pointer]:
          - /url: /cooperativas
        - link "Contacto" [ref=e86] [cursor=pointer]:
          - /url: /contacto
    - generic [ref=e87]:
      - paragraph [ref=e88]: eCo.op — A economia ao serviço da comunidade
      - generic [ref=e89]:
        - button "PT" [ref=e90] [cursor=pointer]
        - generic [aria-hidden] [ref=e91]: ·
        - button "EN" [ref=e92] [cursor=pointer]
        - generic [aria-hidden] [ref=e93]: ·
        - button "ES" [ref=e94] [cursor=pointer]
  - button "Abrir ajuda" [ref=e95] [cursor=pointer]: 💬
  - button "Open Next.js Dev Tools" [ref=e101] [cursor=pointer]
  - alert [ref=e105]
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
  38 |     await page.locator('.home-pesquisa input[type="text"]').fill('xqzwvkj')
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
> 72 |     const foto = await page.locator('.home-sobre img').boundingBox()
     |                                                        ^ Error: locator.boundingBox: Test timeout of 30000ms exceeded.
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