-- ============================================================
-- Cooperativas duplicadas: como fundir e como evitar.
--
-- 1) normalizar_nome_cooperativa(): nome sem diferenças de maiúsculas,
--    espaços ou tipo de apóstrofo (T'inspirar = T’Inspirar).
-- 2) fundir_cooperativas(manter, remover): passa membros, pedidos,
--    mensagens e dados para a cooperativa a manter e apaga a outra.
--    Só pode ser chamada pelo servidor (service role) ou no editor SQL.
-- 3) Índice único no nome normalizado: impede novas duplicadas.
--    Só é criado se já não houver duplicadas — se houver, funde-as
--    primeiro (painel Admin > Cooperativas, ou SQL) e volta a correr
--    este ficheiro.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists ponto jsonb;
alter table cooperativas add column if not exists ramos text[] not null default '{}';
alter table cooperativa_registos add column if not exists ponto jsonb;
alter table cooperativa_registos add column if not exists ramos text[] not null default '{}';

create or replace function public.normalizar_nome_cooperativa(p_nome text)
returns text
language sql
immutable
as $$
  select lower(btrim(regexp_replace(
    translate(coalesce(p_nome, ''), E'\u2019\u2018\u00b4\u0060\u2032', repeat(chr(39), 5)),
    '\s+', ' ', 'g'
  )));
$$;

create or replace function public.fundir_cooperativas(p_manter uuid, p_remover uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_manter cooperativas%rowtype;
  v_remover cooperativas%rowtype;
begin
  if p_manter is null or p_remover is null or p_manter = p_remover then
    raise exception 'Escolhe duas cooperativas diferentes.';
  end if;

  select * into v_manter from cooperativas where id = p_manter for update;
  if not found then raise exception 'A cooperativa a manter não existe.'; end if;
  select * into v_remover from cooperativas where id = p_remover for update;
  if not found then raise exception 'A cooperativa a fundir não existe.'; end if;

  -- A cobrança (Stripe) fica ligada ao id da cooperativa: a que tem
  -- subscrição tem de ser a que se mantém.
  if v_remover.stripe_subscription_id is not null then
    raise exception 'A cooperativa a remover tem uma subscrição Stripe. Mantém essa e funde a outra nela (ou cancela primeiro a subscrição).';
  end if;

  -- Membros (a cobertura de mensalidade fica se alguma das duas a tinha).
  -- O trigger sincronizar_cooperativa_principal atualiza os perfis.
  insert into cooperativa_membros (user_id, cooperativa_id, coberto, criado_em)
  select user_id, p_manter, coberto, criado_em
  from cooperativa_membros
  where cooperativa_id = p_remover
  on conflict (user_id, cooperativa_id)
  do update set coberto = cooperativa_membros.coberto or excluded.coberto;

  delete from cooperativa_membros where cooperativa_id = p_remover;

  -- Pedidos de entrada e mensagens do grupo.
  update cooperativa_pedidos set cooperativa_id = p_manter where cooperativa_id = p_remover;
  update mensagens_cooperativa set cooperativa_id = p_manter where cooperativa_id = p_remover;

  -- Pedidos ainda por confirmar que usam o nome da cooperativa removida.
  update perfis
    set cooperativa_nome = v_manter.nome
    where cooperativa_nome is not null
      and public.normalizar_nome_cooperativa(cooperativa_nome) = public.normalizar_nome_cooperativa(v_remover.nome);
  update cooperativa_registos
    set nome = v_manter.nome
    where estado = 'pendente'
      and public.normalizar_nome_cooperativa(nome) = public.normalizar_nome_cooperativa(v_remover.nome);

  -- Dados: a cooperativa mantida guarda o que já tem e fica com o que lhe falta.
  update cooperativas set
    descricao = coalesce(nullif(descricao, ''), v_remover.descricao),
    localidade = coalesce(nullif(localidade, ''), v_remover.localidade),
    email_publico = coalesce(nullif(email_publico, ''), v_remover.email_publico),
    site = coalesce(nullif(site, ''), v_remover.site),
    telefone = coalesce(nullif(telefone, ''), v_remover.telefone),
    foto_url = coalesce(nullif(foto_url, ''), v_remover.foto_url),
    ponto = coalesce(ponto, v_remover.ponto),
    email_faturacao = coalesce(nullif(email_faturacao, ''), v_remover.email_faturacao),
    ramos = (
      select coalesce(array_agg(distinct r order by r), '{}')
      from unnest(coalesce(ramos, '{}') || coalesce(v_remover.ramos, '{}')) as r
    )
  where id = p_manter;

  delete from cooperativas where id = p_remover;
end;
$$;

revoke all on function public.fundir_cooperativas(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fundir_cooperativas(uuid, uuid) to service_role;

-- Prevenção: nomes iguais (depois de normalizados) deixam de ser possíveis.
do $$
begin
  if exists (
    select 1 from cooperativas
    group by public.normalizar_nome_cooperativa(nome)
    having count(*) > 1
  ) then
    raise notice 'Ainda existem cooperativas duplicadas: funde-as e volta a correr este ficheiro para criar o índice único.';
  else
    create unique index if not exists idx_cooperativas_nome_normalizado
      on cooperativas (public.normalizar_nome_cooperativa(nome));
  end if;
end;
$$;

notify pgrst, 'reload schema';
