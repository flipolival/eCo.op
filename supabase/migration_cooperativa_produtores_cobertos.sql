-- ============================================================
-- Cooperativas com mensalidade ativa só cobrem os produtores que
-- forem explicitamente marcados como "cobertos" pelo plano — os
-- restantes continuam a pagar a mensalidade individual. Isto reflete
-- que a cooperativa paga por blocos de 5 (10€ cada), podendo cobrir
-- menos produtores do que os que tem confirmados.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists cooperativa_coberto boolean not null default false;

-- Migração de transição: cooperativas que já tinham mensalidade ativa
-- antes desta funcionalidade existir continuam a cobrir todos os
-- produtores que já tinham confirmados, para não lhes cancelar a
-- cobertura nem a subscrição Stripe de um dia para o outro. Só depois
-- disto é que a gestão fica manual (ver /perfil/cooperativa/produtores).
update perfis p
set cooperativa_coberto = true
from cooperativas c
where p.cooperativa_id = c.id
  and p.cooperativa_confirmada = true
  and p.tipo = 'produtor'
  and c.stripe_subscription_id is not null;

-- Atualiza a função de verificação: um produtor só fica isento da
-- mensalidade individual se, além de confirmado na cooperativa, for
-- explicitamente coberto pelo plano dela.
create or replace function public.mensalidade_ok(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_tipo text;
  v_cooperativa_id uuid;
  v_cooperativa_confirmada boolean;
  v_cooperativa_coberto boolean;
  v_coop_estado text;
  v_coop_fim_teste timestamptz;
  v_estado text;
  v_fim_teste timestamptz;
begin
  select tipo, cooperativa_id, cooperativa_confirmada, cooperativa_coberto
    into v_tipo, v_cooperativa_id, v_cooperativa_confirmada, v_cooperativa_coberto
  from perfis where user_id = p_user_id;

  if v_tipo is null or v_tipo = 'consumidor' then
    return true;
  end if;

  if v_cooperativa_confirmada and v_cooperativa_coberto and v_cooperativa_id is not null and v_tipo = 'produtor' then
    select estado, data_fim_teste into v_coop_estado, v_coop_fim_teste
    from cooperativas where id = v_cooperativa_id;

    return v_coop_estado = 'ativa' or (v_coop_estado = 'teste' and v_coop_fim_teste > now());
  end if;

  select estado, data_fim_teste into v_estado, v_fim_teste
  from mensalidades where user_id = p_user_id;

  if v_estado is null then
    return true;
  end if;

  return v_estado = 'ativa' or (v_estado = 'teste' and v_fim_teste > now());
end;
$$;
