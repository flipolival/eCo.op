-- ============================================================
-- MIGRAÇÃO: migration_telefone_privado.sql
-- ------------------------------------------------------------
-- CORRIGE UMA FUGA DE DADOS: perfis.telefone era descrito como "privado",
-- mas a política de leitura de "perfis" é auth.uid() is not null, sem
-- limite de colunas. Qualquer utilizador com sessão lia o telefone de
-- todos os outros (várias páginas fazem select('*') a perfis alheios).
--
-- Solução: o telefone passa para "perfis_privados", com RLS só do dono.
--   1. Cria perfis_privados (leitura/escrita apenas pelo próprio).
--   2. Copia os telefones existentes de perfis.
--   3. handle_new_user passa a gravar o telefone aí.
--   4. Remove perfis.telefone.
--
-- NÃO toca em produtores.telefone (é público de propósito: contacto
-- do negócio, mostrado na página do produto).
-- Idempotente: pode ser corrida mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- 1. Tabela privada --------------------------------------------------------
create table if not exists public.perfis_privados (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telefone text check (telefone is null or char_length(telefone) <= 30),
  atualizado_em timestamptz not null default now()
);

alter table public.perfis_privados enable row level security;

drop policy if exists "Utilizador vê os seus dados privados" on public.perfis_privados;
create policy "Utilizador vê os seus dados privados"
  on public.perfis_privados for select using (auth.uid() = user_id);

drop policy if exists "Utilizador cria os seus dados privados" on public.perfis_privados;
create policy "Utilizador cria os seus dados privados"
  on public.perfis_privados for insert with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza os seus dados privados" on public.perfis_privados;
create policy "Utilizador atualiza os seus dados privados"
  on public.perfis_privados for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Utilizador apaga os seus dados privados" on public.perfis_privados;
create policy "Utilizador apaga os seus dados privados"
  on public.perfis_privados for delete using (auth.uid() = user_id);

revoke all on public.perfis_privados from anon;

-- 2. Trigger de registo: grava o telefone na tabela privada ----------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
  v_telefone text := nullif(trim(left(new.raw_user_meta_data->>'telefone', 30)), '');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    false
  )
  on conflict (user_id) do nothing;

  -- Consumidores/negócios: telefone privado. Produtores guardam-no em
  -- produtores.telefone (público), como já acontecia.
  if v_tipo <> 'produtor' and v_telefone is not null then
    insert into public.perfis_privados (user_id, telefone)
    values (new.id, v_telefone)
    on conflict (user_id) do nothing;
  end if;

  if v_tipo = 'produtor' then
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      true
    )
    on conflict (user_id) do nothing;
  end if;

  if v_tipo in ('produtor', 'negocio') then
    insert into public.mensalidades (user_id, tipo)
    values (new.id, v_tipo)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- 3. Copia os telefones existentes e remove a coluna pública ----------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'perfis' and column_name = 'telefone'
  ) then
    insert into public.perfis_privados (user_id, telefone)
    select user_id, nullif(trim(left(telefone, 30)), '')
    from public.perfis
    where nullif(trim(telefone), '') is not null
    on conflict (user_id) do update set telefone = excluded.telefone;

    alter table public.perfis drop column telefone;
  end if;
end $$;

-- ------------------------------------------------------------
-- VERIFICAÇÃO (correr à parte, depois de aplicar e de publicar o código novo):
--   select column_name from information_schema.columns
--   where table_name = 'perfis' and column_name = 'telefone';   -- 0 linhas
--   select polname from pg_policy where polrelid = 'public.perfis_privados'::regclass;
-- Teste manual: com a sessão do utilizador A,
--   await supabase.from('perfis_privados').select('*').eq('user_id', '<id-do-B>')
-- tem de devolver 0 linhas.
--
-- ORDEM: o código antigo de perfil/editar lê e escreve perfis.telefone.
-- Publica o código novo e corre esta migração na mesma janela, senão
-- guardar o perfil falha até ambos estarem no ar.
-- ------------------------------------------------------------
