import { test, expect, type Browser, type Page } from '@playwright/test'
import { definirIdioma, entrar, abrir, semChavesCruas, semErroDeAplicacao } from './helpers'
import { previaMensagem } from '../lib/previaMensagem'
import { urlAnexoPermitido } from '../lib/imagemForum'

/**
 * Chats de grupo (cooperativa e comunidade): permissões, mensagens ao vivo,
 * anexos e notificações.
 *
 * As partes de "lógica pura" correm sempre. O resto precisa de DUAS contas de
 * TESTE que sejam membros da cooperativa e da comunidade de teste (ver
 * supabase/seed_e2e_chat_grupo.sql), num projeto Supabase de teste:
 *
 *   E2E_MEMBRO_A_EMAIL / E2E_MEMBRO_A_PASSWORD
 *   E2E_MEMBRO_B_EMAIL / E2E_MEMBRO_B_PASSWORD
 *
 * Sem elas, esses testes ficam "skipped". Envia mensagens e notificações
 * reais: nunca apontar à base de dados de produção.
 */

const A = { email: process.env.E2E_MEMBRO_A_EMAIL, password: process.env.E2E_MEMBRO_A_PASSWORD }
const B = { email: process.env.E2E_MEMBRO_B_EMAIL, password: process.env.E2E_MEMBRO_B_PASSWORD }
const temContas = !!(A.email && A.password && B.email && B.password)

const ID_COOPERATIVA = '00000000-0000-4000-8000-0000000000c1'
const ID_COMUNIDADE = '00000000-0000-4000-8000-0000000000c2'

const chats = [
  {
    nome: 'cooperativa',
    caminho: `/perfil/cooperativa/mensagens?cooperativa=${ID_COOPERATIVA}`,
    tipo: 'cooperativa' as const,
    aviso: /escreveu à cooperativa/i,
  },
  {
    nome: 'comunidade',
    caminho: `/comunidades/${ID_COMUNIDADE}/mensagens`,
    tipo: 'comunidade' as const,
    aviso: /escreveu à comunidade/i,
  },
]

const cabecalhos: Record<string, string> = process.env.E2E_TOKEN ? { 'x-e2e-token': process.env.E2E_TOKEN } : {}

/** Segunda pessoa, numa sessão à parte (cookies próprios). */
async function entrarComo(browser: Browser, baseURL: string | undefined, conta: typeof B) {
  const context = await browser.newContext({ baseURL, extraHTTPHeaders: cabecalhos })
  const page = await context.newPage()
  await definirIdioma(page, 'pt')
  await entrar(page, conta.email!, conta.password!)
  return { context, page }
}

async function escrever(page: Page, texto: string) {
  const editor = page.locator('.msg-compositor .editor-forum-imagens')
  await editor.click()
  await editor.fill(texto)
}

const enviar = (page: Page) => page.locator('.msg-compositor button[type="submit"]')

// --- Lógica pura: corre sempre, sem contas nem rede ---------------------------

test.describe('lógica dos chats de grupo', () => {
  test('previaMensagem: imagens viram ícone, texto longo é cortado, anexo descreve-se', () => {
    expect(previaMensagem('olá  mundo\n\n ![foto](https://x/y.png) fim')).toBe('olá mundo 📷 fim')
    expect(previaMensagem('a'.repeat(500)).length).toBe(200)
    expect(previaMensagem('', 'horario.pdf')).toBe('Enviou um anexo: horario.pdf')
    expect(previaMensagem('   ')).toBe('Enviou uma imagem')
  })

  test('urlAnexoPermitido: só aceita ficheiros do armazenamento da app', () => {
    const antes = process.env.NEXT_PUBLIC_SUPABASE_URL
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://projeto.supabase.co'
    try {
      const bom = 'https://projeto.supabase.co/storage/v1/object/public/forum-anexos/uid/ficheiro.pdf'
      expect(urlAnexoPermitido(bom)).toBe(true)
      for (const mau of [
        'https://phishing.example/storage/v1/object/public/forum-anexos/x.pdf', // outro domínio
        'https://projeto.supabase.co.phishing.example/storage/v1/object/public/forum-anexos/x.pdf',
        'https://projeto.supabase.co/storage/v1/object/public/outro-bucket/x.pdf', // outro bucket
        'http://projeto.supabase.co/storage/v1/object/public/forum-anexos/x.pdf', // sem https
        'javascript:alert(1)',
        '',
        null,
        undefined,
      ]) {
        expect(urlAnexoPermitido(mau as string | null | undefined), String(mau)).toBe(false)
      }
    } finally {
      if (antes === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
      else process.env.NEXT_PUBLIC_SUPABASE_URL = antes
    }
  })

  test('/api/notificar-grupo exige sessão', async ({ request }) => {
    const resposta = await request.post('/api/notificar-grupo', {
      data: { tipo: 'cooperativa', mensagemId: '00000000-0000-4000-8000-000000000000' },
    })
    expect(resposta.status()).toBe(401)
  })
})

// --- Com duas contas de teste -------------------------------------------------

for (const chat of chats) {
  test.describe(`chat da ${chat.nome}`, () => {
    test.skip(!temContas, 'defina E2E_MEMBRO_A_* e E2E_MEMBRO_B_* (e corra supabase/seed_e2e_chat_grupo.sql)')
    test.describe.configure({ mode: 'serial' })

    test.beforeEach(async ({ page }) => {
      await definirIdioma(page, 'pt')
      await entrar(page, A.email!, A.password!)
    })

    test('abre sem erros, com cabeçalho de grupo e editor', async ({ page }) => {
      const erros = await abrir(page, chat.caminho)
      await semErroDeAplicacao(page)
      await semChavesCruas(page, chat.caminho)
      await expect(page.locator('.msg-conversa-cabecalho h1')).toBeVisible()
      await expect(page.locator('.msg-compositor .editor-forum-imagens')).toBeVisible()
      expect(erros, `Erros de JavaScript em ${chat.caminho}`).toEqual([])
    })

    test('uma mensagem escrita aparece na bolha de quem escreve e chega à outra pessoa sem recarregar', async ({
      page,
      browser,
      baseURL,
    }, info) => {
      const texto = `E2E ${chat.nome} ${info.project.name} ${Date.now()}`
      const outra = await entrarComo(browser, baseURL, B)
      try {
        await outra.page.goto(chat.caminho)
        await expect(outra.page.locator('.msg-compositor')).toBeVisible()

        await page.goto(chat.caminho)
        await escrever(page, texto)
        await expect(enviar(page)).toBeEnabled()
        await enviar(page).click()
        await expect(page.locator('.msg-bolha--minha', { hasText: texto })).toBeVisible()

        // A outra pessoa não recarregou: vem do Realtime ou, no máximo, da atualização de reserva (20 s).
        const recebida = outra.page.locator('.msg-bolha--outra', { hasText: texto })
        await expect(recebida).toBeVisible({ timeout: 35_000 })
        await expect(recebida.locator('.msg-bolha-autor')).toBeVisible()
      } finally {
        await outra.context.close()
      }
    })

    test('as outras pessoas são avisadas, e só quem escreveu a mensagem pode pedir o aviso', async ({
      page,
      browser,
      baseURL,
    }, info) => {
      const texto = `E2E aviso ${chat.nome} ${info.project.name} ${Date.now()}`
      const outra = await entrarComo(browser, baseURL, B)
      try {
        await page.goto(chat.caminho)
        await escrever(page, texto)
        const pedido = page.waitForRequest('**/api/notificar-grupo')
        await enviar(page).click()
        const mensagemId = (await pedido).postDataJSON().mensagemId as string
        expect(mensagemId).toMatch(/^[0-9a-f-]{36}$/)
        await expect(page.locator('.msg-bolha--minha', { hasText: texto })).toBeVisible()

        // B não escreveu esta mensagem: não pode disparar avisos com ela.
        const intruso = await outra.page.request.post('/api/notificar-grupo', { data: { tipo: chat.tipo, mensagemId } })
        expect(intruso.status()).toBe(404)

        // Pedidos inválidos
        const invalido = await page.request.post('/api/notificar-grupo', { data: { tipo: 'outra-coisa', mensagemId } })
        expect(invalido.status()).toBe(400)
        const inexistente = await page.request.post('/api/notificar-grupo', {
          data: { tipo: chat.tipo, mensagemId: '00000000-0000-4000-8000-0000000000ff' },
        })
        expect(inexistente.status()).toBe(404)

        // Cada mensagem só dispara uma ronda de avisos.
        const repetido = await page.request.post('/api/notificar-grupo', { data: { tipo: chat.tipo, mensagemId } })
        expect(repetido.status()).toBe(200)
        expect((await repetido.json()).repetido).toBe(true)

        // B recebe o aviso (criado em segundo plano: pode demorar uns segundos).
        await expect(async () => {
          await outra.page.goto('/notificacoes')
          await expect(outra.page.getByText(chat.aviso).first()).toBeVisible({ timeout: 3_000 })
        }).toPass({ timeout: 30_000 })
      } finally {
        await outra.context.close()
      }
    })

    test('um ficheiro anexado aparece como ligação ao armazenamento da app', async ({ page, browser, baseURL }, info) => {
      const nome = `nota-e2e-${info.project.name}-${Date.now()}.txt`
      const outra = await entrarComo(browser, baseURL, B)
      try {
        await outra.page.goto(chat.caminho)
        await page.goto(chat.caminho)
        await page.locator('.msg-compositor input[type="file"]').setInputFiles({
          name: nome,
          mimeType: 'text/plain',
          buffer: Buffer.from('anexo de teste'),
        })
        // Só o anexo, sem texto: também se pode enviar.
        await expect(enviar(page)).toBeEnabled()
        await enviar(page).click()

        const ligacao = page.locator('.msg-bolha--minha a', { hasText: nome })
        await expect(ligacao).toBeVisible({ timeout: 15_000 })
        await expect(ligacao).toHaveAttribute('href', /\/storage\/v1\/object\/public\/forum-anexos\//)

        await expect(outra.page.locator('.msg-bolha--outra a', { hasText: nome })).toBeVisible({ timeout: 35_000 })
      } finally {
        await outra.context.close()
      }
    })
  })
}
