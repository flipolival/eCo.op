-- ============================================================
-- Jeira: projetos de voluntariado puro (sem boletos). Qualquer
-- utilizador pode criar um projeto; só quem o cria gere as suas
-- tarefas e candidatos. Um projeto sem comunidade é visível a
-- todos; associado a uma comunidade, só é visível a membros
-- confirmados dessa comunidade (mesma lógica de
-- public.membro_de_comunidade já usada para as publicações).
-- ============================================================

create table if not exists jeira_projetos (
  id uuid primary key default uuid_generate_v4(),
  criado_por uuid references auth.users(id) on delete cascade not null,
  comunidade_id uuid references comunidades(id) on delete set null,
  titulo text not null,
  descricao text,
  ramo text not null check (ramo in (
    'alimentacao', 'agua', 'habitacao', 'saude', 'educacao',
    'energia', 'transporte', 'comunicacao', 'outro'
  )),
  vagas integer not null default 1 check (vagas >= 1),
  prazo date,
  estado text not null default 'aberto' check (estado in ('aberto', 'em_curso', 'concluido', 'cancelado')),
  criado_em timestamptz default now()
);

create index if not exists idx_jeira_projetos_comunidade on jeira_projetos(comunidade_id);
create index if not exists idx_jeira_projetos_criado_por on jeira_projetos(criado_por);
create index if not exists idx_jeira_projetos_ramo on jeira_projetos(ramo);

create table if not exists jeira_tarefas (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid references jeira_projetos(id) on delete cascade not null,
  titulo text not null,
  concluida boolean not null default false,
  criado_em timestamptz default now()
);

create index if not exists idx_jeira_tarefas_projeto on jeira_tarefas(projeto_id);

create table if not exists jeira_candidaturas (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid references jeira_projetos(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  mensagem text,
  estado text not null default 'pendente' check (estado in ('pendente', 'aceite', 'recusado')),
  criado_em timestamptz default now(),
  unique (projeto_id, user_id)
);

create index if not exists idx_jeira_candidaturas_projeto on jeira_candidaturas(projeto_id);
create index if not exists idx_jeira_candidaturas_user on jeira_candidaturas(user_id);

alter table jeira_projetos enable row level security;
alter table jeira_tarefas enable row level security;
alter table jeira_candidaturas enable row level security;

-- Reaproveita public.membro_de_comunidade(uuid), já criada em
-- migration_comunidades.sql.
create or replace function public.jeira_projeto_visivel(p_comunidade_id uuid, p_criado_por uuid)
returns boolean
language sql
security definer
stable
as $$
  select p_comunidade_id is null
    or p_criado_por = auth.uid()
    or public.membro_de_comunidade(p_comunidade_id);
$$;

create or replace function public.jeira_projeto_visivel_por_id(p_projeto_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.jeira_projetos p
    where p.id = p_projeto_id and public.jeira_projeto_visivel(p.comunidade_id, p.criado_por)
  );
$$;

drop policy if exists "Projetos de jeira visíveis conforme a comunidade" on jeira_projetos;
create policy "Projetos de jeira visíveis conforme a comunidade"
  on jeira_projetos for select
  using (public.jeira_projeto_visivel(comunidade_id, criado_por));

drop policy if exists "Qualquer utilizador cria um projeto de jeira" on jeira_projetos;
create policy "Qualquer utilizador cria um projeto de jeira"
  on jeira_projetos for insert
  with check (auth.uid() = criado_por);

drop policy if exists "Só quem criou gere o projeto de jeira" on jeira_projetos;
create policy "Só quem criou gere o projeto de jeira"
  on jeira_projetos for update
  using (auth.uid() = criado_por)
  with check (auth.uid() = criado_por);

drop policy if exists "Só quem criou apaga o projeto de jeira" on jeira_projetos;
create policy "Só quem criou apaga o projeto de jeira"
  on jeira_projetos for delete
  using (auth.uid() = criado_por);

drop policy if exists "Tarefas visíveis com o projeto" on jeira_tarefas;
create policy "Tarefas visíveis com o projeto"
  on jeira_tarefas for select
  using (public.jeira_projeto_visivel_por_id(projeto_id));

drop policy if exists "Só quem criou o projeto gere as tarefas" on jeira_tarefas;
create policy "Só quem criou o projeto gere as tarefas"
  on jeira_tarefas for all
  using (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()))
  with check (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()));

drop policy if exists "Candidato e criador veem as candidaturas" on jeira_candidaturas;
create policy "Candidato e criador veem as candidaturas"
  on jeira_candidaturas for select
  using (
    user_id = auth.uid()
    or exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid())
  );

drop policy if exists "Utilizador candidata-se a um projeto visível" on jeira_candidaturas;
create policy "Utilizador candidata-se a um projeto visível"
  on jeira_candidaturas for insert
  with check (auth.uid() = user_id and public.jeira_projeto_visivel_por_id(projeto_id));

drop policy if exists "Criador aceita ou recusa candidaturas" on jeira_candidaturas;
create policy "Criador aceita ou recusa candidaturas"
  on jeira_candidaturas for update
  using (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()))
  with check (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()));

drop policy if exists "Candidato retira a sua candidatura" on jeira_candidaturas;
create policy "Candidato retira a sua candidatura"
  on jeira_candidaturas for delete
  using (user_id = auth.uid());
