-- ============================================================
-- A edição/criação de conta só permitia indicar telefone para
-- produtores (guardado em produtores.telefone, público). Acrescenta
-- um telefone opcional a qualquer tipo de conta (guardado em
-- perfis.telefone, privado) e uma página pessoal / website
-- (público, mostrado no perfil).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists telefone text;
alter table perfis add column if not exists website text;

-- Atualiza o trigger de registo para também guardar o telefone
-- indicado por consumidores/negócios (produtores continuam a
-- guardar o telefone em produtores.telefone, como já acontecia).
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
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada, telefone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    false,
    case when v_tipo <> 'produtor' then new.raw_user_meta_data->>'telefone' else null end
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    -- aprovado = true: por agora a mensalidade ainda não existe (fase de
    -- teste), por isso todos os produtores ficam aprovados/visíveis desde
    -- logo. Quando a cobrança da mensalidade estiver ativa, a aprovação
    -- passa a ficar condicionada à confirmação do pagamento.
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

  if v_tipo in ('produtor', 'negocio') then
    insert into public.mensalidades (user_id, tipo)
    values (new.id, v_tipo)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;
