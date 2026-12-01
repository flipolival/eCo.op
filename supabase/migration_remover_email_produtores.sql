-- ============================================================
-- MIGRAÇÃO: migration_remover_email_produtores.sql
-- ------------------------------------------------------------
-- CORRIGE UMA FUGA DE DADOS: produtores.email guardava o email de LOGIN
-- (new.email) e a política "Produtores aprovados são públicos" é
-- using (aprovado = true), sem limite de colunas. Qualquer pessoa, até
-- sem sessão, lia o email de login de todos os produtores aprovados
-- (e as páginas que fazem select('*, produtores(*)') devolvem-no).
--
-- Nenhum código da aplicação lê produtores.email, e o valor ficava
-- desatualizado se a pessoa mudasse o email da conta. Por isso:
--   1. handle_new_user deixa de o preencher;
--   2. a coluna é removida (o email de login continua em auth.users).
--
-- O contacto público do negócio é produtores.telefone, que não muda.
-- Idempotente. Executar no editor SQL do Supabase.
-- (Se ainda não correste migration_telefone_privado.sql, corre-a antes
--  ou depois: já não escreve o email.)
-- ============================================================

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

alter table public.produtores drop column if exists email;

-- ------------------------------------------------------------
-- VERIFICAÇÃO:
--   select column_name from information_schema.columns
--   where table_name = 'produtores' and column_name = 'email';   -- 0 linhas
-- Teste manual (sem sessão, com a anon key):
--   await supabase.from('produtores').select('email')   -> erro (coluna inexistente)
-- Registar um produtor novo e confirmar que a linha em "produtores" é criada.
-- ------------------------------------------------------------
