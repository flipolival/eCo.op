-- Tópicos do fórum exclusivos de uma comunidade.
-- Um tópico com comunidade_id preenchido só é visto (e respondido) pelos
-- membros dessa comunidade e pelo autor; sem comunidade_id continua público.
-- Correr no SQL Editor do Supabase.

alter table forum_topicos
  add column if not exists comunidade_id uuid references comunidades(id) on delete cascade;

create index if not exists idx_forum_topicos_comunidade on forum_topicos(comunidade_id);

-- Ver tópicos: públicos, ou da minha comunidade, ou meus.
drop policy if exists "Tópicos são públicos" on forum_topicos;
drop policy if exists "Tópicos públicos ou da minha comunidade" on forum_topicos;
create policy "Tópicos públicos ou da minha comunidade"
  on forum_topicos for select
  using (
    comunidade_id is null
    or auth.uid() = autor_id
    or public.utilizador_em_alguma_comunidade(array[comunidade_id])
  );

-- Criar tópicos: para uma comunidade, só quem é membro.
drop policy if exists "Utilizador autenticado cria tópicos" on forum_topicos;
create policy "Utilizador autenticado cria tópicos"
  on forum_topicos for insert
  with check (
    auth.uid() = autor_id
    and (comunidade_id is null or public.utilizador_em_alguma_comunidade(array[comunidade_id]))
  );

-- Respostas: só visíveis (e permitidas) se o tópico for visível para o utilizador.
-- A subconsulta respeita a política de forum_topicos acima.
drop policy if exists "Respostas são públicas" on forum_respostas;
drop policy if exists "Respostas visíveis se o tópico for visível" on forum_respostas;
create policy "Respostas visíveis se o tópico for visível"
  on forum_respostas for select
  using (exists (select 1 from forum_topicos t where t.id = forum_respostas.topico_id));

drop policy if exists "Utilizador autenticado responde" on forum_respostas;
create policy "Utilizador autenticado responde"
  on forum_respostas for insert
  with check (
    auth.uid() = autor_id
    and exists (select 1 from forum_topicos t where t.id = forum_respostas.topico_id)
  );
