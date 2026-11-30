-- ============================================================
-- SEGURANÇA: notificações e limite de pedidos.
--
-- 1) A política "Qualquer visitante pode criar notificações"
--    (with check (true)) deixava QUALQUER pessoa — mesmo sem conta,
--    só com a anon key pública — inserir notificações com texto e
--    link à escolha para qualquer utilizador (phishing dentro da
--    app), contornando as rotas /api. As notificações passam a ser
--    criadas só pelo servidor (service role, que ignora a RLS):
--    /api/notificar, /api/notificar-novidade e
--    /api/notificar-procura-sem-resultado.
--    Cada pessoa continua a ver, marcar como lidas e apagar as suas.
--
-- 2) Tabela e função para limitar o número de pedidos às rotas
--    abertas (por utilizador ou por IP). Só o servidor lhes acede.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase ANTES de publicar o código novo.
-- ============================================================

drop policy if exists "Qualquer visitante pode criar notificações" on notificacoes;

create table if not exists public.limite_taxa_eventos (
  id bigint generated always as identity primary key,
  chave text not null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_limite_taxa_chave_criado on public.limite_taxa_eventos (chave, criado_em);

-- RLS ligada e sem políticas: nenhum pedido do browser lhe acede.
alter table public.limite_taxa_eventos enable row level security;
revoke all on public.limite_taxa_eventos from anon, authenticated;

-- Devolve false se a chave já fez p_max pedidos nos últimos p_janela_segundos
-- (máximo: 1 dia); caso contrário regista o pedido e devolve true.
create or replace function public.consumir_limite(p_chave text, p_max integer, p_janela_segundos integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
begin
  -- Serializa pedidos simultâneos da mesma chave.
  perform pg_advisory_xact_lock(hashtext(p_chave));

  select count(*) into v_total
  from public.limite_taxa_eventos
  where chave = p_chave
    and criado_em > now() - make_interval(secs => p_janela_segundos);

  if v_total >= p_max then
    return false;
  end if;

  insert into public.limite_taxa_eventos (chave) values (p_chave);

  -- Limpeza ocasional dos registos antigos.
  if random() < 0.02 then
    delete from public.limite_taxa_eventos where criado_em < now() - interval '2 days';
  end if;

  return true;
end;
$$;

revoke all on function public.consumir_limite(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consumir_limite(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
