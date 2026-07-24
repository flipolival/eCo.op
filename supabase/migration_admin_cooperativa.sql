-- ============================================================
-- Substitui o mecanismo de confirmação de cooperativa (que era por
-- apadrinhamento entre membros) por confirmação centralizada de um
-- administrador. Também introduz o conceito de "administrador":
-- uma conta normal, com uma flag extra, que consegue rever e
-- confirmar pedidos de cooperativa em /admin/cooperativas.
-- ============================================================

alter table perfis add column if not exists eh_admin boolean not null default false;

-- Já não é preciso guardar quem confirmou (era usado para saber se
-- alguém era "fundador"); mantemos a coluna para não partir nada que
-- já exista, mas deixa de ser usada por código novo.

-- Simplifica o trigger de criação de conta: a cooperativa nunca mais
-- fica confirmada automaticamente (nem para quem é o primeiro a
-- indicá-la) — fica sempre pendente, à espera de um administrador.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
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

-- ============================================================
-- IMPORTANTE — passo manual:
-- Depois de correres esta migração, torna-te administrador correndo
-- (substitui pelo teu email):
--
-- update perfis set eh_admin = true
-- where user_id = (select id from auth.users where email = 'o-teu-email@exemplo.com');
-- ============================================================
