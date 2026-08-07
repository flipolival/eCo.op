-- ============================================================
-- Mensalidade para produtores e negócios, com 2 meses de teste
-- grátis. Cooperativas pagam em conjunto, com desconto: 10€ por
-- cada bloco de 5 produtores confirmados na cooperativa (em vez de
-- 5€ por produtor a título individual).
--
-- Cobrança feita via Stripe Subscriptions (ver lib/stripe.ts,
-- lib/mensalidade.ts e app/api/stripe/webhook). Esta migração só
-- trata do lado da base de dados.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- ---------------------------------------------
-- Cooperativas — normaliza o que até agora era só um texto livre
-- (perfis.cooperativa_nome), para poder ter uma subscrição Stripe
-- própria por cooperativa.
-- ---------------------------------------------
create table if not exists cooperativas (
  id uuid primary key default uuid_generate_v4(),
  nome text not null unique,
  estado text not null default 'teste' check (estado in ('teste', 'ativa', 'atrasada', 'cancelada')),
  data_fim_teste timestamptz not null default (now() + interval '60 days'),
  email_faturacao text, -- contacto responsável por pagar a mensalidade da cooperativa (definido por um admin)
  stripe_customer_id text,
  stripe_subscription_id text,
  criado_em timestamptz default now()
);

alter table perfis add column if not exists cooperativa_id uuid references cooperativas(id) on delete set null;

-- Cria uma cooperativa para cada nome já confirmado por alguém e
-- liga os respetivos perfis (o desconto só interessa a quem está
-- confirmado; pedidos pendentes continuam a usar só cooperativa_nome).
insert into cooperativas (nome)
select distinct cooperativa_nome
from perfis
where cooperativa_confirmada = true and cooperativa_nome is not null
on conflict (nome) do nothing;

update perfis p
set cooperativa_id = c.id
from cooperativas c
where p.cooperativa_confirmada = true
  and p.cooperativa_nome is not null
  and lower(p.cooperativa_nome) = lower(c.nome);

alter table cooperativas enable row level security;

create policy "Cooperativas são públicas"
  on cooperativas for select using (true);

-- ---------------------------------------------
-- Mensalidade individual (produtores e negócios que não estão numa
-- cooperativa confirmada). Consumidores não têm linha nesta tabela.
-- ---------------------------------------------
create table if not exists mensalidades (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('produtor', 'negocio')),
  estado text not null default 'teste' check (estado in ('teste', 'ativa', 'atrasada', 'cancelada')),
  data_fim_teste timestamptz not null default (now() + interval '60 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

alter table mensalidades enable row level security;

create policy "Utilizador vê a sua própria mensalidade"
  on mensalidades for select using (auth.uid() = user_id);

-- ---------------------------------------------
-- Cria automaticamente a linha de mensalidade para quem se regista
-- como produtor ou negócio (o teste de 60 dias começa na conta).
-- ---------------------------------------------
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

-- ---------------------------------------------
-- Verifica se a conta está em dia com a mensalidade (ou isenta,
-- por ser consumidor). Usada nas policies abaixo para bloquear
-- publicar produtos / receber encomendas quando atrasada.
-- Produtores numa cooperativa confirmada dependem do estado da
-- cooperativa, não do estado individual.
-- ---------------------------------------------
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
  v_coop_estado text;
  v_coop_fim_teste timestamptz;
  v_estado text;
  v_fim_teste timestamptz;
begin
  select tipo, cooperativa_id, cooperativa_confirmada
    into v_tipo, v_cooperativa_id, v_cooperativa_confirmada
  from perfis where user_id = p_user_id;

  if v_tipo is null or v_tipo = 'consumidor' then
    return true;
  end if;

  if v_cooperativa_confirmada and v_cooperativa_id is not null and v_tipo = 'produtor' then
    select estado, data_fim_teste into v_coop_estado, v_coop_fim_teste
    from cooperativas where id = v_cooperativa_id;

    return v_coop_estado = 'ativa' or (v_coop_estado = 'teste' and v_coop_fim_teste > now());
  end if;

  select estado, data_fim_teste into v_estado, v_fim_teste
  from mensalidades where user_id = p_user_id;

  if v_estado is null then
    return true; -- sem linha de mensalidade (não devia acontecer para produtor/negocio, mas não bloqueia por omissão)
  end if;

  return v_estado = 'ativa' or (v_estado = 'teste' and v_fim_teste > now());
end;
$$;

-- ---------------------------------------------
-- Aplica o bloqueio: produtor atrasado não consegue criar/editar
-- produtos nem receber novas encomendas.
-- ---------------------------------------------
drop policy if exists "Produtor gere os seus produtos" on produtos;
create policy "Produtor gere os seus produtos"
  on produtos for all
  using (
    produtor_id in (select id from produtores where user_id = auth.uid())
  )
  with check (
    produtor_id in (select id from produtores where user_id = auth.uid())
    and public.mensalidade_ok(auth.uid())
  );

-- Um negócio (ou produtor) com a mensalidade atrasada não consegue
-- fazer novas encomendas; consumidores não são afetados (mensalidade_ok
-- devolve true para quem não é produtor/negocio).
drop policy if exists "Utilizador autenticado faz encomendas" on encomendas;
create policy "Utilizador autenticado faz encomendas"
  on encomendas for insert
  with check (auth.uid() = comprador_id and public.mensalidade_ok(auth.uid()));
