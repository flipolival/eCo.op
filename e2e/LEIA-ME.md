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
| `detalhes.spec.ts` | página de um produto e de um tópico do fórum (precisa dos dados de `supabase/seed_e2e.sql`) |
| `mapa-leaflet.spec.ts` | mapas com o Leaflet servido pelo próprio site, sem `unpkg.com` nem violações de CSP (precisa de `npm install`, que copia o Leaflet para `public/leaflet/`) |
| `chat-grupo.spec.ts` | chats da cooperativa e da comunidade: mensagens ao vivo, anexos, avisos e permissões de `/api/notificar-grupo` (a lógica pura corre sempre; o resto precisa de duas contas, ver abaixo) |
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

## Dados de teste (para `detalhes.spec.ts`)

O teste abre `/produtos/<id>` e `/forum/<id>` com ids fixos e procura "Mel E2E" e
"Topico E2E". Corre `supabase/seed_e2e.sql` no editor SQL do projeto Supabase de
**teste** (é idempotente). Precisa de haver pelo menos um utilizador em
`auth.users`, que fica como autor do tópico.

## Contra o site publicado

Com `E2E_BASE_URL` os testes correm em série. Se a Vercel responder 403, define
`E2E_TOKEN` e cria no projeto (Firewall → Custom Rules) uma regra que deixe passar
pedidos com o cabeçalho `x-e2e-token` igual a esse valor.

## O que estes testes não cobrem (ainda)

Os fluxos que criam dados (publicar um produto, fazer e confirmar um pedido, mensagens,
pagamentos, notificações push, emails) não estão incluídos, porque dependem de um
ambiente de teste com dados controlados. São os próximos a acrescentar.

## Chats de grupo (para `chat-grupo.spec.ts`)

Precisa de **duas** contas de teste que sejam membros da mesma cooperativa e da mesma comunidade:

```bash
E2E_MEMBRO_A_EMAIL=... E2E_MEMBRO_A_PASSWORD=...
E2E_MEMBRO_B_EMAIL=... E2E_MEMBRO_B_PASSWORD=...
```

1. No projeto Supabase de **teste**, corre as migrações `migration_anexos_mensagens_grupo.sql` e
   (opcional, para as mensagens chegarem na hora) `migration_realtime_mensagens.sql`.
2. Edita os dois emails no início de `supabase/seed_e2e_chat_grupo.sql` e corre-o no editor SQL
   (é idempotente). Cria "Cooperativa E2E" e "Comunidade E2E" com ids fixos e põe lá as duas contas.
3. `npx playwright test e2e/chat-grupo.spec.ts`

Sem as variáveis, só correm os 3 testes de lógica pura (pré-visualização das notificações, validação
dos endereços dos anexos e `/api/notificar-grupo` sem sessão). Os outros ficam "skipped".
