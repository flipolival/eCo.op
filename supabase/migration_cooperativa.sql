-- ============================================================
-- Permite que qualquer conta (consumidor, negócio, ou produtor) se
-- identifique como parte de uma cooperativa, com um mecanismo de
-- confirmação por apadrinhamento:
--
-- - A primeira pessoa a indicar o nome de uma cooperativa fica
--   confirmada automaticamente (é a "fundadora" dessa cooperativa
--   na plataforma).
-- - Quem indicar o nome de uma cooperativa que já tem alguém
--   confirmado fica "pendente", até que alguém já confirmado dessa
--   mesma cooperativa a confirme manualmente (em /perfil/cooperativa).
-- ============================================================

alter table perfis add column if not exists cooperativa_nome text;
alter table perfis add column if not exists cooperativa_confirmada boolean not null default false;
alter table perfis add column if not exists cooperativa_confirmada_por uuid references auth.users(id) on delete set null;

create index if not exists idx_perfis_cooperativa on perfis(lower(cooperativa_nome));

-- Atualiza o trigger de criação de conta para também tratar da
-- cooperativa (ver migration_trigger_criar_perfil.sql para o resto
-- da lógica, que se mantém igual).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
  v_ja_ha_confirmado boolean := false;
begin
  if v_cooperativa is not null then
    select exists(
      select 1 from public.perfis
      where lower(cooperativa_nome) = lower(v_cooperativa) and cooperativa_confirmada = true
    ) into v_ja_ha_confirmado;
  end if;

  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    case when v_cooperativa is not null and not v_ja_ha_confirmado then true else false end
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
