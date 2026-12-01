# Mercado Local — marketplace de produtores locais

Protótipo inicial de uma plataforma de anúncios (estilo OLX) para pequenos
produtores promoverem os seus produtos. A plataforma **não processa pagamentos
nem gere entregas** — apenas liga produtor e consumidor, que combinam tudo
diretamente. O modelo de negócio é uma **mensalidade cobrada aos produtores**
pela manutenção da plataforma.

## O que já está feito neste protótipo

- Estrutura do projeto em Next.js (App Router) + TypeScript
- Esquema de base de dados (`supabase/schema.sql`) com produtores, categorias e produtos
- Página institucional (`/`)
- Listagem pública de produtos (`/produtos`)
- Página de detalhe de produto com contacto direto ao produtor (`/produtos/[id]`)
- Registo de produtores (`/produtor/registo`)
- Login de produtores (`/produtor/login`)
- Painel do produtor para publicar/remover produtos (`/produtor/dashboard`)
- Estilos globais (`app/globals.css`) — tema próprio, sem template genérico

## O que falta fazer (próximos passos no Claude Code)

Este protótipo é a base. Para continuar o desenvolvimento, abre esta pasta no
**Claude Code** e pede para avançar com os pontos abaixo, um a um:

1. **Criar o projeto Supabase** (gratuito para começar em supabase.com), correr
   o `supabase/schema.sql` no editor SQL, e copiar as chaves para `.env.local`
   (usa `.env.example` como modelo).
2. **Upload de fotos dos produtos** — atualmente o campo `fotos` é só um array
   de URLs. Falta integrar o Supabase Storage (ou Cloudinary) para os
   produtores fazerem upload de imagens no painel.
3. **Aprovação de produtores** — construir um pequeno painel de administração
   (só para ti) para aprovares novos produtores antes de ficarem visíveis
   (campo `aprovado` já existe na base de dados).
4. **Mensalidade via Stripe** — integrar o Stripe Billing (subscrições) para
   cobrar a mensalidade aos produtores e bloquear automaticamente o painel
   de quem não tiver a subscrição ativa (campo `subscricao_ativa` já existe).
5. **Filtros de pesquisa** — adicionar filtros por categoria e localidade na
   página `/produtos`.
6. **Responsividade e testes em telemóvel** — a maioria dos utilizadores vai
   aceder via telemóvel; validar toda a experiência nesse formato.
7. **Deploy** — colocar o projeto no ar via Vercel (gratuito) ligado a este
   repositório GitHub.

## Como correr localmente

```bash
npm install
cp .env.example .env.local   # depois preenche com as tuas chaves do Supabase
npm run dev
```

Abre http://localhost:3000

## Estrutura de pastas

```
app/
  page.tsx                    → página institucional
  produtos/page.tsx           → listagem pública de produtos
  produtos/[id]/page.tsx      → detalhe de um produto
  produtor/registo/page.tsx   → registo de novos produtores
  produtor/login/page.tsx     → login de produtores
  produtor/dashboard/page.tsx → painel para gerir produtos
  globals.css                 → estilos
lib/
  supabase.ts                 → cliente Supabase + tipos
supabase/
  schema.sql                  → esquema da base de dados
```

## Licença

O código está licenciado sob a licença MIT (ver `LICENSE`). O nome e o logótipo
eCo.op não estão cobertos por esta licença.

## Segurança

Nunca submetas chaves, `.env*` nem dumps da base de dados. Usa `.env.example` como
modelo. Para reportar uma vulnerabilidade, escreve para apoio@ecoop-app.com.
