# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: login-registo.spec.ts >> página de login >> "Entrar" e "Criar conta" ficam lado a lado, com o mesmo tamanho
- Location: e2e\login-registo.spec.ts:11:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.boundingBox: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('.form-botoes-lado-a-lado a')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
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
    - button "Voltar à página anterior" [ref=e13] [cursor=pointer]: ←
  - main [ref=e14]:
    - generic [ref=e15]:
      - heading "Entrar" [level=1] [ref=e16]
      - paragraph [ref=e17]: Entra com a tua conta de consumidor, de produtor / prestador, ou de negócio.
      - generic [ref=e18]:
        - generic [ref=e19]:
          - text: Email
          - textbox "Email" [ref=e20]
        - generic [ref=e21]:
          - text: Palavra-passe
          - textbox "Palavra-passe" [ref=e22]
        - button "Entrar" [ref=e23] [cursor=pointer]
      - paragraph [ref=e24]:
        - link "Esqueci-me da palavra-passe" [ref=e25] [cursor=pointer]:
          - /url: /recuperar-password
      - paragraph [ref=e26]:
        - text: Ainda não tens conta?
        - link "Regista-te como consumidor, produtor / prestador ou negócio." [ref=e27] [cursor=pointer]:
          - /url: /registo
  - contentinfo [ref=e28]:
    - generic [ref=e29]:
      - generic [ref=e30]:
        - strong [ref=e31]: Explorar
        - link "Mercado" [ref=e32] [cursor=pointer]:
          - /url: /produtos
        - link "Banco de Serviços" [ref=e33] [cursor=pointer]:
          - /url: /banco-servicos
        - link "Biblioteca de Coisas" [ref=e34] [cursor=pointer]:
          - /url: /biblioteca
        - link "Roteiro de Materiais" [ref=e35] [cursor=pointer]:
          - /url: /cadeia-circular
        - link "Ajudadas" [ref=e36] [cursor=pointer]:
          - /url: /ajudadas
      - link [ref=e37] [cursor=pointer]:
        - /url: /
        - img "Logo eCo.op" [ref=e38]
      - generic [ref=e39]:
        - strong [ref=e40]: Comunidade
        - link "Fórum" [ref=e41] [cursor=pointer]:
          - /url: /forum
        - link "Como funciona" [ref=e42] [cursor=pointer]:
          - /url: /como-funciona
        - link "T'inspirar" [ref=e43] [cursor=pointer]:
          - /url: https://tinspirar.org
        - link "Cooperativas registadas" [ref=e44] [cursor=pointer]:
          - /url: /cooperativas
        - link "Contacto" [ref=e45] [cursor=pointer]:
          - /url: /contacto
    - generic [ref=e46]:
      - paragraph [ref=e47]: eCo.op — A economia ao serviço da comunidade
      - generic [ref=e48]:
        - button "PT" [ref=e49] [cursor=pointer]
        - generic [aria-hidden] [ref=e50]: ·
        - button "EN" [ref=e51] [cursor=pointer]
        - generic [aria-hidden] [ref=e52]: ·
        - button "ES" [ref=e53] [cursor=pointer]
  - button "Abrir ajuda" [ref=e54] [cursor=pointer]: 💬
  - button "Open Next.js Dev Tools" [ref=e60] [cursor=pointer]
  - alert [ref=e64]
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test'
  2  | 
  3  | test.describe('cabeçalho', () => {
  4  |   test('sem sessão iniciada não há botão "Criar conta" no cabeçalho', async ({ page }) => {
  5  |     await page.goto('/')
  6  |     await expect(page.locator('.nav-criar-conta')).toHaveCount(0)
  7  |   })
  8  | })
  9  | 
  10 | test.describe('página de login', () => {
  11 |   test('"Entrar" e "Criar conta" ficam lado a lado, com o mesmo tamanho', async ({ page }) => {
  12 |     await page.goto('/login')
  13 |     const entrar = await page.locator('form button[type="submit"]').boundingBox()
> 14 |     const criar = await page.locator('.form-botoes-lado-a-lado a').boundingBox()
     |                                                                    ^ Error: locator.boundingBox: Test timeout of 30000ms exceeded.
  15 |     expect(entrar && criar).toBeTruthy()
  16 |     expect(Math.abs(entrar!.width - criar!.width)).toBeLessThan(1.5)
  17 |     expect(Math.abs(entrar!.height - criar!.height)).toBeLessThan(1.5)
  18 |     expect(Math.abs(entrar!.y - criar!.y)).toBeLessThan(1.5)
  19 |     expect(criar!.x).toBeGreaterThan(entrar!.x)
  20 |   })
  21 | 
  22 |   test('"Criar conta" leva ao registo', async ({ page }) => {
  23 |     await page.goto('/login')
  24 |     await page.locator('.form-botoes-lado-a-lado a').click()
  25 |     await expect(page).toHaveURL(/\/registo/)
  26 |   })
  27 | 
  28 |   test('"Criar conta" mantém o destino pedido (?next=)', async ({ page }) => {
  29 |     await page.goto('/login?next=/produtos/novo')
  30 |     const href = await page.locator('.form-botoes-lado-a-lado a').getAttribute('href')
  31 |     expect(href).toContain('/registo?next=')
  32 |     expect(decodeURIComponent(href!)).toContain('/produtos/novo')
  33 |   })
  34 | 
  35 |   test('credenciais inválidas mostram uma mensagem de erro', async ({ page }) => {
  36 |     await page.goto('/login')
  37 |     await page.locator('input[type="email"]').fill('nao-existe@exemplo.invalid')
  38 |     await page.locator('input[type="password"]').fill('password-errada-123')
  39 |     await page.locator('form button[type="submit"]').click()
  40 |     await expect(page.locator('.form-mensagem--erro')).toBeVisible({ timeout: 20_000 })
  41 |     await expect(page).toHaveURL(/\/login/)
  42 |   })
  43 | 
  44 |   test('campos vazios não submetem o formulário', async ({ page }) => {
  45 |     await page.goto('/login')
  46 |     await page.locator('form button[type="submit"]').click()
  47 |     await expect(page).toHaveURL(/\/login/)
  48 |     const invalido = await page.locator('input[type="email"]').evaluate((i: HTMLInputElement) => i.validity.valueMissing)
  49 |     expect(invalido).toBe(true)
  50 |   })
  51 | 
  52 |   test('"Esqueci a palavra-passe" abre a recuperação', async ({ page }) => {
  53 |     await page.goto('/login')
  54 |     await page.locator('a[href="/recuperar-password"]').click()
  55 |     await expect(page).toHaveURL(/\/recuperar-password/)
  56 |     await expect(page.locator('input[type="email"]')).toBeVisible()
  57 |   })
  58 | })
  59 | 
  60 | test.describe('página de registo', () => {
  61 |   test('campos obrigatórios impedem o envio vazio', async ({ page }) => {
  62 |     await page.goto('/registo')
  63 |     await page.locator('form button[type="submit"]').click()
  64 |     await expect(page).toHaveURL(/\/registo/)
  65 |     const emFalta = await page.locator('form :invalid').count()
  66 |     expect(emFalta).toBeGreaterThan(0)
  67 |   })
  68 | 
  69 |   test('mostra o campo do nome do negócio só quando se escolhe "produtor"', async ({ page }) => {
  70 |     await page.goto('/registo')
  71 |     const antes = await page.locator('form input').count()
  72 |     await page.locator('form select').selectOption('produtor')
  73 |     const depois = await page.locator('form input').count()
  74 |     expect(depois).toBeGreaterThan(antes)
  75 |     await page.locator('form select').selectOption('consumidor')
  76 |     expect(await page.locator('form input').count()).toBe(antes)
  77 |   })
  78 | 
  79 |   test('a opção "negócio" está desativada (em breve)', async ({ page }) => {
  80 |     await page.goto('/registo')
  81 |     await expect(page.locator('form select option[value="negocio"]')).toBeDisabled()
  82 |   })
  83 | })
  84 | 
```