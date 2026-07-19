-- ============================================================
-- Nova secção "Cadeia Circular": fomento da economia circular,
-- desde a matéria-prima (doada ou vendida a valores baixos) até
-- à transformação, distribuição, consumo e reutilização de
-- resíduos, ligando pessoas ao longo de toda a cadeia.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists materiais_circulares (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  etapa text not null, -- materia_prima, transformacao, distribuicao, consumo, reutilizacao
  tipo_oferta text not null default 'doacao', -- doacao, venda
  preco numeric(10,2),
  quantidade numeric(10,2),
  unidade text default 'kg',
  descricao text,
  localidade text,
  regiao jsonb, -- polígono desenhado no mapa (mesmo formato usado em produtos/produtores)
  origem_id uuid references materiais_circulares(id) on delete set null, -- publicação anterior da cadeia de onde este material veio
  ativo boolean not null default true,
  criado_em timestamptz default now()
);

create index if not exists idx_materiais_circulares_etapa on materiais_circulares(etapa);
create index if not exists idx_materiais_circulares_user on materiais_circulares(user_id);

-- Caso a tabela já exista de uma versão anterior desta migração, garante
-- que as colunas novas (região e ligação em cadeia) ficam lá na mesma.
alter table materiais_circulares add column if not exists regiao jsonb;
alter table materiais_circulares add column if not exists origem_id uuid references materiais_circulares(id) on delete set null;

-- Formas de pagamento independentes, igual ao formulário de produtos do
-- Mercado (1 € = 1 boleto): aceitar dinheiro e/ou boletos, ou ser doação
-- (o que exclui as outras duas).
alter table materiais_circulares add column if not exists aceita_dinheiro boolean not null default true;
alter table materiais_circulares add column if not exists aceita_boletos boolean not null default false;
alter table materiais_circulares add column if not exists eh_doacao boolean not null default false;

update materiais_circulares set
  eh_doacao = (tipo_oferta = 'doacao'),
  aceita_dinheiro = (tipo_oferta = 'venda'),
  aceita_boletos = false
where tipo_oferta is not null and eh_doacao is distinct from true and aceita_dinheiro is distinct from true;

-- Pedidos/trocas de materiais da Cadeia Circular, com o mesmo fluxo de
-- aceitar -> marcar entregue -> o beneficiário confirmar receção (só aí
-- os boletos mudam de dono, se for esse o método de pagamento escolhido).
create table if not exists trocas_circulares (
  id uuid primary key default uuid_generate_v4(),
  material_id uuid references materiais_circulares(id) on delete cascade not null,
  solicitante_id uuid references auth.users(id) on delete cascade not null,
  publicador_id uuid references auth.users(id) on delete cascade not null,
  quantidade numeric(10,2),
  metodo_pagamento text not null check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao')),
  mensagem text,
  estado text not null default 'pendente', -- pendente, aceite, aguarda_confirmacao, concluida, cancelada
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index if not exists idx_trocas_circulares_solicitante on trocas_circulares(solicitante_id);
create index if not exists idx_trocas_circulares_publicador on trocas_circulares(publicador_id);

alter table trocas_circulares enable row level security;

drop policy if exists "Participantes veem as suas trocas circulares" on trocas_circulares;
create policy "Participantes veem as suas trocas circulares"
  on trocas_circulares for select
  using (auth.uid() = solicitante_id or auth.uid() = publicador_id);

drop policy if exists "Utilizador autenticado pede uma troca circular" on trocas_circulares;
create policy "Utilizador autenticado pede uma troca circular"
  on trocas_circulares for insert
  with check (auth.uid() = solicitante_id);

drop policy if exists "Participantes atualizam a sua troca circular" on trocas_circulares;
create policy "Participantes atualizam a sua troca circular"
  on trocas_circulares for update
  using (auth.uid() = solicitante_id or auth.uid() = publicador_id);

alter table materiais_circulares enable row level security;

drop policy if exists "Materiais da cadeia circular são públicos para leitura" on materiais_circulares;
create policy "Materiais da cadeia circular são públicos para leitura"
  on materiais_circulares for select using (true);

drop policy if exists "Utilizador autenticado publica os seus materiais" on materiais_circulares;
create policy "Utilizador autenticado publica os seus materiais"
  on materiais_circulares for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza os seus próprios materiais" on materiais_circulares;
create policy "Utilizador atualiza os seus próprios materiais"
  on materiais_circulares for update
  using (auth.uid() = user_id);

drop policy if exists "Utilizador elimina os seus próprios materiais" on materiais_circulares;
create policy "Utilizador elimina os seus próprios materiais"
  on materiais_circulares for delete
  using (auth.uid() = user_id);

-- Nova categoria de notificação, desligada por omissão (segue o mesmo
-- padrão das outras novidades da comunidade).
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares boolean not null default false;
