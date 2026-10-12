-- ============================================================
-- Várias cooperativas por pessoa + localização das cooperativas.
--
-- Até aqui cada perfil só tinha UMA cooperativa (perfis.cooperativa_id).
-- Passa a existir cooperativa_membros: uma linha por pessoa e por
-- cooperativa de que é membro confirmado.
--
-- Os campos perfis.cooperativa_* continuam a existir, mas passam a
-- refletir só a cooperativa "principal" (a mais antiga), mantida
-- automaticamente por um trigger. Assim, o que ainda os usa (selos,
-- filtros, desconto de produtor...) continua a funcionar sem mudanças.
--
-- Inclui ainda:
--  - membro_confirmado_da_cooperativa() e mesma_cooperativa_confirmada()
--    a olharem para TODAS as cooperativas da pessoa;
--  - cooperativas.ponto / cooperativa_registos.ponto (mapa).
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase ANTES de migration_economia_cooperativa.sql.
-- ============================================================

create table if not exists cooperativa_membros (
  user_id uuid not null references perfis(user_id) on delete cascade,
  cooperativa_id uuid not null references cooperativas(id) on delete cascade,
  coberto boolean not null default false,
  criado_em timestamptz not null default now(),
  primary key (user_id, cooperativa_id)
);

create index if not exists idx_cooperativa_membros_cooperativa on cooperativa_membros(cooperativa_id);

alter table cooperativa_membros enable row level security;

-- A pertença é visível a quem tem sessão (a lista de membros já é mostrada
-- na página da cooperativa). Só o servidor (service role) escreve.
drop policy if exists "Membros de cooperativas são visíveis a quem tem sessão" on cooperativa_membros;
create policy "Membros de cooperativas são visíveis a quem tem sessão"
  on cooperativa_membros for select to authenticated using (true);

-- Passa para a nova tabela quem já estava confirmado.
insert into cooperativa_membros (user_id, cooperativa_id, coberto)
select p.user_id, p.cooperativa_id, coalesce(p.cooperativa_coberto, false)
from perfis p
where p.cooperativa_confirmada = true and p.cooperativa_id is not null
on conflict (user_id, cooperativa_id) do nothing;

-- Mantém perfis.cooperativa_* = cooperativa principal (a mais antiga).
create or replace function public.sincronizar_cooperativa_principal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_coop uuid;
  v_nome text;
  v_coberto boolean;
begin
  select m.cooperativa_id, c.nome, m.coberto
    into v_coop, v_nome, v_coberto
  from cooperativa_membros m
  join cooperativas c on c.id = m.cooperativa_id
  where m.user_id = v_user
  order by m.criado_em, c.nome
  limit 1;

  if v_coop is null then
    update perfis
    set cooperativa_id = null, cooperativa_confirmada = false, cooperativa_coberto = false, cooperativa_nome = null
    where user_id = v_user;
  else
    update perfis
    set cooperativa_id = v_coop, cooperativa_nome = v_nome, cooperativa_confirmada = true, cooperativa_coberto = v_coberto
    where user_id = v_user;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_sincronizar_cooperativa_principal on cooperativa_membros;
create trigger trg_sincronizar_cooperativa_principal
  after insert or update or delete on cooperativa_membros
  for each row execute function public.sincronizar_cooperativa_principal();

-- Quem está a ver é membro confirmado desta cooperativa?
create or replace function public.membro_confirmado_da_cooperativa(p_cooperativa_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from cooperativa_membros
    where user_id = auth.uid() and cooperativa_id = p_cooperativa_id
  );
$$;

-- Quem está a ver partilha alguma cooperativa (confirmada) com o dono?
create or replace function public.mesma_cooperativa_confirmada(dono_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from cooperativa_membros a
    join cooperativa_membros b on a.cooperativa_id = b.cooperativa_id
    where a.user_id = auth.uid() and b.user_id = dono_id
  );
$$;

-- Localização no mapa (lat/lng) das cooperativas e dos pedidos de registo.
alter table cooperativas add column if not exists ponto jsonb;
alter table cooperativa_registos add column if not exists ponto jsonb;

notify pgrst, 'reload schema';
