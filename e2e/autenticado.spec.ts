import { test } from '@playwright/test'
import { abrir, entrar, semChavesCruas, semErroDeAplicacao } from './helpers'

/**
 * Estes testes precisam de contas de TESTE num projeto Supabase de teste
 * (nunca na base de dados de produção). Definem-se por variáveis de ambiente;
 * sem elas, os testes ficam marcados como "skipped".
 *
 *   E2E_CONSUMIDOR_EMAIL / E2E_CONSUMIDOR_PASSWORD
 *   E2E_PRODUTOR_EMAIL   / E2E_PRODUTOR_PASSWORD
 *   E2E_ADMIN_EMAIL      / E2E_ADMIN_PASSWORD
 */
const perfis = [
  {
    nome: 'consumidor',
    email: process.env.E2E_CONSUMIDOR_EMAIL,
    password: process.env.E2E_CONSUMIDOR_PASSWORD,
    paginas: [
      '/perfil',
      '/perfil/editar',
      '/perfil/preferencias',
      '/minhas-encomendas',
      '/mensagens',
      '/notificacoes',
      '/comunidades',
      '/perfil/cooperativa',
      '/perfil/cooperativa/pedidos',
      '/banco-boletos',
      '/banco-boletos/carteira',
      '/biblioteca/meus-itens',
      '/banco-servicos/meus-servicos',
      '/cadeia-circular/minhas-publicacoes',
      '/ajudadas/meus-projetos',
    ],
  },
  {
    nome: 'produtor',
    email: process.env.E2E_PRODUTOR_EMAIL,
    password: process.env.E2E_PRODUTOR_PASSWORD,
    paginas: ['/produtor/dashboard', '/produtor/produtos', '/produtor/encomendas', '/produtos/novo', '/perfil'],
  },
  {
    nome: 'administrador',
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
    paginas: [
      '/admin/cooperativas',
      '/admin/mensalidades',
      '/admin/mensalidades-cooperativas',
      '/admin/negocio-interessados',
    ],
  },
]

for (const perfil of perfis) {
  test.describe(`sessão de ${perfil.nome}`, () => {
    test.skip(!perfil.email || !perfil.password, `defina as variáveis E2E_* para o perfil ${perfil.nome}`)

    test.beforeEach(async ({ page }) => {
      await entrar(page, perfil.email!, perfil.password!)
    })

    for (const caminho of perfil.paginas) {
      test(`${caminho} abre sem erros nem chaves cruas`, async ({ page }) => {
        const erros = await abrir(page, caminho)
        await semErroDeAplicacao(page)
        await semChavesCruas(page, caminho)
        test.expect(erros, `Erros de JavaScript em ${caminho}`).toEqual([])
      })
    }
  })
}
