-- ============================================================
-- Mensagens de grupo entre membros confirmados da mesma
-- cooperativa (separado das mensagens diretas 1-para-1 que já
-- existiam). Usa a tabela `cooperativas` criada em
-- migration_mensalidades.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists mensagens_cooperativa (
  id uuid primary key default uuid_generate_v4(),
  cooperativa_id uuid references cooperativas(id) on delete cascade not null,
  autor_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_cooperativa_cooperativa on mensagens_cooperativa(cooperativa_id);

alter table mensagens_cooperativa enable row level security;

-- Reaproveitada por ambas as policies abaixo: só quem está confirmado
-- nessa cooperativa (perfis.cooperativa_confirmada = true) pode ler ou
-- escrever no grupo dela.
create or replace function public.membro_confirmado_da_cooperativa(p_cooperativa_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  -- Versão para várias cooperativas (ver migration_cooperativas_multiplas.sql).
  -- Se ainda não existir a tabela, corre primeiro essa migração.
  select exists(
    select 1 from cooperativa_membros
    where user_id = auth.uid()
      and cooperativa_id = p_cooperativa_id
  );
$$;

drop policy if exists "Membros confirmados veem as mensagens da cooperativa" on mensagens_cooperativa;
create policy "Membros confirmados veem as mensagens da cooperativa"
  on mensagens_cooperativa for select
  using (public.membro_confirmado_da_cooperativa(cooperativa_id));

drop policy if exists "Membros confirmados escrevem na cooperativa" on mensagens_cooperativa;
create policy "Membros confirmados escrevem na cooperativa"
  on mensagens_cooperativa for insert
  with check (auth.uid() = autor_id and public.membro_confirmado_da_cooperativa(cooperativa_id));
