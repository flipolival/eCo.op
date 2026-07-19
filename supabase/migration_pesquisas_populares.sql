-- ============================================================
-- Cria a tabela "pesquisas_populares" e a função
-- "registar_pesquisa", usadas em app/api/pesquisas/route.ts
-- para sugestões de autocompletar e ranking de mais procurados —
-- não existiam no schema (bug: a rota falhava em runtime).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists pesquisas_populares (
  termo text primary key,
  contagem integer not null default 1,
  atualizado_em timestamptz default now()
);

alter table pesquisas_populares enable row level security;

drop policy if exists "Pesquisas populares são públicas para leitura" on pesquisas_populares;
create policy "Pesquisas populares são públicas para leitura"
  on pesquisas_populares for select using (true);

-- Incrementa (ou cria) a contagem de um termo pesquisado. Corre com
-- privilégios do dono da função para poder escrever mesmo sendo chamada
-- pela chave anónima, já que não há política de insert/update direta.
create or replace function registar_pesquisa(termo_pesquisado text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into pesquisas_populares (termo, contagem, atualizado_em)
  values (lower(trim(termo_pesquisado)), 1, now())
  on conflict (termo)
  do update set contagem = pesquisas_populares.contagem + 1, atualizado_em = now();
end;
$$;
