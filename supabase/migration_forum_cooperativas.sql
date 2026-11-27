-- Tópicos do fórum exclusivos de uma cooperativa.
-- Um tópico com cooperativa_id preenchido só é visto (e respondido) pelos
-- membros dessa cooperativa e pelo autor; sem cooperativa_id (nem comunidade_id)
-- continua público. Um tópico é de uma comunidade OU de uma cooperativa.
-- Correr no SQL Editor do Supabase, depois de migration_forum_comunidades.sql.

alter table forum_topicos
  add column if not exists cooperativa_id uuid references cooperativas(id) on delete cascade;

create index if not exists idx_forum_topicos_cooperativa on forum_topicos(cooperativa_id);

alter table forum_topicos drop constraint if exists forum_topicos_comunidade_ou_cooperativa;
alter table forum_topicos
  add constraint forum_topicos_comunidade_ou_cooperativa
  check (comunidade_id is null or cooperativa_id is null);

-- Sou membro (confirmado) desta cooperativa?
create or replace function public.utilizador_em_cooperativa(coop uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativa_membros
    where user_id = auth.uid() and cooperativa_id = coop
  );
$$;

-- Ver tópicos: públicos, ou da minha comunidade, ou da minha cooperativa, ou meus.
drop policy if exists "Tópicos públicos ou da minha comunidade" on forum_topicos;
drop policy if exists "Tópicos públicos, da minha comunidade ou da minha cooperativa" on forum_topicos;
create policy "Tópicos públicos, da minha comunidade ou da minha cooperativa"
  on forum_topicos for select
  using (
    (comunidade_id is null and cooperativa_id is null)
    or auth.uid() = autor_id
    or (comunidade_id is not null and public.utilizador_em_alguma_comunidade(array[comunidade_id]))
    or (cooperativa_id is not null and public.utilizador_em_cooperativa(cooperativa_id))
  );

-- Criar tópicos: para uma comunidade ou cooperativa, só quem é membro.
drop policy if exists "Utilizador autenticado cria tópicos" on forum_topicos;
create policy "Utilizador autenticado cria tópicos"
  on forum_topicos for insert
  with check (
    auth.uid() = autor_id
    and (comunidade_id is null or public.utilizador_em_alguma_comunidade(array[comunidade_id]))
    and (cooperativa_id is null or public.utilizador_em_cooperativa(cooperativa_id))
  );

-- As políticas de forum_respostas (migration_forum_comunidades.sql) já dependem
-- da visibilidade do tópico, por isso cobrem também as cooperativas.
