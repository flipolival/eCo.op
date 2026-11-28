# Testes end-to-end (Playwright Test)

## Instalar (uma vez)

```bash
npm i -D @playwright/test
npx playwright install chromium
```

Acrescenta ao `package.json`, em `scripts`:

```json
"test:e2e": "playwright test",
"test:e2e:ui": "playwright test --ui"
```

E ao `.gitignore`:

```
/test-results/
/playwright-report/
```

## Correr

```bash
npm run test:e2e                      # todos, em desktop e telemóvel (arranca a app sozinho)
npm run test:e2e:ui                   # modo interativo, para ver e depurar
npx playwright test e2e/home.spec.ts  # um só ficheiro
npx playwright show-report            # relatório HTML do último teste
E2E_BASE_URL=https://o-teu-site npx playwright test   # contra um site já publicado
```

## O que cada ficheiro testa

| Ficheiro | Cobre |
|---|---|
| `publico.spec.ts` | 17 páginas públicas em PT, EN e ES: abrem, sem erros de JavaScript, sem chaves de tradução cruas |
| `home.spec.ts` | secções, pesquisa geral, foto e texto "O que é a eCo.op", espaço símbolo-título nos cartões (telemóvel) |
| `idioma.spec.ts` | mudar PT/ES/EN e a escolha ficar guardada |
| `login-registo.spec.ts` | cabeçalho sem "Criar conta", botões do login, erros de login, validação do registo |
| `autenticado.spec.ts` | páginas de consumidor, produtor e administrador (precisa de contas de teste) |

## Contas de teste (para `autenticado.spec.ts`)

Cria um projeto Supabase **separado** só para testes (não uses o de produção), com
o Stripe em modo de teste, e põe as chaves desse projeto no `.env.local`. Depois define:

```bash
E2E_CONSUMIDOR_EMAIL=... E2E_CONSUMIDOR_PASSWORD=...
E2E_PRODUTOR_EMAIL=...   E2E_PRODUTOR_PASSWORD=...
E2E_ADMIN_EMAIL=...      E2E_ADMIN_PASSWORD=...
```

Sem estas variáveis, esses testes aparecem como "skipped" e o resto corre normalmente.

## O que estes testes não cobrem (ainda)

Os fluxos que criam dados (publicar um produto, fazer e confirmar um pedido, mensagens,
pagamentos, notificações push, emails) não estão incluídos, porque dependem de um
ambiente de teste com dados controlados. São os próximos a acrescentar.
