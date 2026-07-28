-- ============================================================
-- Comunidades: grupos criados por qualquer utilizador (diferente
-- da "cooperativa", que representa uma cooperativa real e passa
-- por confirmação de um administrador). Quem cria uma comunidade
-- pode convidar outras pessoas através de um código, e ao publicar
-- um serviço, um item da biblioteca ou um material do roteiro,
-- pode escolher partilhar com o mundo, com uma ou mais das suas
-- comunidades, ou com ambos.
-- ============================================================

create table if not exists comunidades (
  id uuid primary key default uuid_generate_v4(),
  nome text not null,
  descricao text,
  criado_por uuid references auth.users(id) on delete cascade not null,
  codigo_convite text not null unique,
  criado_em timestamptz default now()
);

create table if not exists comunidade_membros (
  comunidade_id uuid references comunidades(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  codigo_usado text,
  entrou_em timestamptz default now(),
  primary key (comunidade_id, user_id)
);

create index if not exists idx_comunidade_membros_user on comunidade_membros(user_id);

alter table comunidades enable row level security;
alter table comunidade_membros enable row level security;

-- Função auxiliar: verdadeiro se auth.uid() for membro da comunidade
-- dada. security definer para evitar o problema de "ovo e galinha"
-- com as políticas RLS de comunidade_membros/comunidades.
create or replace function public.membro_de_comunidade(p_comunidade_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.comunidade_id = p_comunidade_id and m.user_id = auth.uid()
  );
$$;

-- Função auxiliar: verdadeiro se auth.uid() for membro de alguma das
-- comunidades dadas (usada para decidir a visibilidade de publicações).
create or replace function public.utilizador_em_alguma_comunidade(p_comunidades uuid[])
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.user_id = auth.uid() and m.comunidade_id = any(p_comunidades)
  );
$$;

-- Função auxiliar: verdadeiro se o código dado corresponder à
-- comunidade (ou se quem pede for já a/o fundador/a, para o
-- auto-ingresso no momento da criação).
create or replace function public.codigo_convite_valido(p_comunidade_id uuid, p_codigo text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id
      and (c.criado_por = auth.uid() or c.codigo_convite = upper(trim(coalesce(p_codigo, ''))))
  );
$$;

-- Procura uma comunidade pelo código de convite, sem expor a
-- listagem de comunidades nem os códigos de outras comunidades.
create or replace function public.obter_comunidade_por_codigo(p_codigo text)
returns table(id uuid, nome text, descricao text)
language sql
security definer
stable
as $$
  select id, nome, descricao from public.comunidades
  where codigo_convite = upper(trim(coalesce(p_codigo, '')));
$$;

drop policy if exists "Membros veem as suas comunidades" on comunidades;
create policy "Membros veem as suas comunidades"
  on comunidades for select
  using (criado_por = auth.uid() or public.membro_de_comunidade(id));

drop policy if exists "Utilizador autenticado cria uma comunidade" on comunidades;
create policy "Utilizador autenticado cria uma comunidade"
  on comunidades for insert
  with check (auth.uid() = criado_por);

drop policy if exists "Fundador atualiza a comunidade" on comunidades;
create policy "Fundador atualiza a comunidade"
  on comunidades for update
  using (criado_por = auth.uid())
  with check (criado_por = auth.uid());

drop policy if exists "Fundador apaga a comunidade" on comunidades;
create policy "Fundador apaga a comunidade"
  on comunidades for delete
  using (criado_por = auth.uid());

drop policy if exists "Membros veem os membros da mesma comunidade" on comunidade_membros;
create policy "Membros veem os membros da mesma comunidade"
  on comunidade_membros for select
  using (user_id = auth.uid() or public.membro_de_comunidade(comunidade_id));

drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
  );

drop policy if exists "Utilizador sai de uma comunidade" on comunidade_membros;
create policy "Utilizador sai de uma comunidade"
  on comunidade_membros for delete
  using (user_id = auth.uid());

-- ============================================================
-- Partilha de publicações com uma ou mais comunidades e/ou o mundo
-- ============================================================

alter table boletos_servicos add column if not exists partilha_mundo boolean not null default true;
alter table boletos_servicos add column if not exists partilha_comunidades uuid[] not null default '{}';

alter table biblioteca_itens add column if not exists partilha_mundo boolean not null default true;
alter table biblioteca_itens add column if not exists partilha_comunidades uuid[] not null default '{}';

alter table materiais_circulares add column if not exists partilha_mundo boolean not null default true;
alter table materiais_circulares add column if not exists partilha_comunidades uuid[] not null default '{}';

drop policy if exists "Serviços ativos são públicos" on boletos_servicos;
create policy "Serviços ativos são públicos"
  on boletos_servicos for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );

drop policy if exists "Itens são públicos" on biblioteca_itens;
create policy "Itens são públicos"
  on biblioteca_itens for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );

drop policy if exists "Materiais da cadeia circular são públicos para leitura" on materiais_circulares;
create policy "Materiais da cadeia circular são públicos para leitura"
  on materiais_circulares for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );
