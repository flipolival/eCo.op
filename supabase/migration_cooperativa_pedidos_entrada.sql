-- ============================================================
-- Entrar numa cooperativa / Registar cooperativa.
--
-- 1) cooperativa_pedidos: pedidos de entrada de um utilizador numa
--    cooperativa já existente. Cada pedido tem um token secreto,
--    enviado por email à cooperativa (cooperativas.email_publico),
--    que permite confirmar ou rejeitar sem ter conta na eCo.op.
-- 2) cooperativa_registos: pedidos para registar uma cooperativa
--    nova, com os dados de contacto, à espera de um administrador
--    (em /admin/cooperativas). Ao confirmar, a cooperativa é criada
--    com estes dados.
--
-- Só o servidor (service role) escreve nestas tabelas; cada
-- utilizador só consegue ler os seus próprios pedidos.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists cooperativa_pedidos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  cooperativa_id uuid references cooperativas(id) on delete cascade not null,
  token text not null unique,
  estado text not null default 'pendente' check (estado in ('pendente', 'confirmado', 'rejeitado')),
  enviado_para text,
  criado_em timestamptz default now(),
  respondido_em timestamptz
);

create index if not exists idx_cooperativa_pedidos_user on cooperativa_pedidos(user_id);

alter table cooperativa_pedidos enable row level security;

drop policy if exists "Utilizador vê os seus pedidos de entrada" on cooperativa_pedidos;
create policy "Utilizador vê os seus pedidos de entrada"
  on cooperativa_pedidos for select using (user_id = auth.uid());

create table if not exists cooperativa_registos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  nome text not null,
  email text not null,
  localidade text,
  descricao text,
  estado text not null default 'pendente' check (estado in ('pendente', 'confirmado', 'rejeitado')),
  criado_em timestamptz default now()
);

create index if not exists idx_cooperativa_registos_user on cooperativa_registos(user_id);

alter table cooperativa_registos enable row level security;

drop policy if exists "Utilizador vê os seus registos de cooperativa" on cooperativa_registos;
create policy "Utilizador vê os seus registos de cooperativa"
  on cooperativa_registos for select using (user_id = auth.uid());

notify pgrst, 'reload schema';
