-- ============================================================
-- Corrige o erro "new row violates row-level security policy
-- for table perfis" que passou a acontecer depois de ativarmos
-- a confirmação de email.
--
-- Antes, a conta ficava com sessão ativa logo após o signUp, e o
-- código conseguia inserir a linha em "perfis" (e "produtores")
-- porque auth.uid() já correspondia ao novo utilizador. Com a
-- confirmação de email ativada, NÃO há sessão até a pessoa
-- clicar no link do email — e sem sessão, auth.uid() é nulo,
-- pelo que a RLS bloqueia sempre esse insert.
--
-- A solução standard do Supabase para isto é um trigger na tabela
-- auth.users, que corre com privilégios de "security definer"
-- (ou seja, ignora a RLS) e cria o perfil (e o produtor, se for
-- o caso) a partir dos dados enviados em signUp({ options: { data: {...} } }).
-- ============================================================

-- A tabela produtores não tinha uma restrição UNIQUE em user_id
-- (só uma foreign key) — sem isso, "on conflict (user_id)" no
-- trigger abaixo falhava. Adiciona-se aqui, de forma seguro para
-- correr mais do que uma vez.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'produtores_user_id_key'
  ) then
    alter table produtores add constraint produtores_user_id_key unique (user_id);
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao'
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
