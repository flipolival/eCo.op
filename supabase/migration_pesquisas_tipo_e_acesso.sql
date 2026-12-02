-- ============================================================
-- Corrige a pesquisa do Mercado (app/api/pesquisas/route.ts):
--
-- 1. A rota filtra por pesquisas_populares.tipo e chama
--    registar_pesquisa(termo_pesquisado, tipo_pesquisa), mas o SQL
--    do repositório não tinha a coluna nem o segundo parâmetro:
--    "mais procurados" vinha sempre vazio e registar devolvia 500.
--    Acrescenta-se a coluna "tipo" (o termo passa a ser único por
--    separador) e a nova assinatura da função.
--
-- 2. registar_pesquisa é SECURITY DEFINER e estava executável por
--    anon (chave pública, no bundle do browser): dava para chamar
--    /rest/v1/rpc/registar_pesquisa diretamente, ignorando o limite
--    de 60 pedidos/hora da rota, inflacionar o ranking e fazer
--    crescer a tabela sem limite. Passa a só poder ser executada
--    pelo service_role (a rota chama-a com o cliente de serviço,
--    depois de aplicar o limite por IP).
--
-- Seguro de repetir. Executar no editor SQL do Supabase.
-- ============================================================

-- 1) Coluna "tipo" e chave primária (termo, tipo)
alter table pesquisas_populares
  add column if not exists tipo text not null default 'produtos';

alter table pesquisas_populares
  drop constraint if exists pesquisas_populares_tipo_check;
alter table pesquisas_populares
  add constraint pesquisas_populares_tipo_check
  check (tipo in ('produtos', 'servicos', 'segunda-mao'));

alter table pesquisas_populares
  drop constraint if exists pesquisas_populares_pkey;
alter table pesquisas_populares
  add primary key (termo, tipo);

-- Escrita só através da função (não há políticas de insert/update);
-- retira-se também o privilégio de base, por defesa em profundidade.
revoke insert, update, delete, truncate on pesquisas_populares from anon, authenticated;

-- Políticas de escrita criadas à mão no painel (não existem em nenhuma
-- migração: "Qualquer um pode registar uma pesquisa", "Qualquer um pode
-- atualizar a contagem"). A escrita é só pela função registar_pesquisa, por
-- isso apagam-se todas as que não sejam de leitura, seja qual for o nome.
do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'pesquisas_populares'
      and cmd <> 'SELECT'
  loop
    execute format('drop policy %I on public.pesquisas_populares', p.policyname);
  end loop;
end
$$;

drop policy if exists "Pesquisas populares são públicas para leitura" on pesquisas_populares;
create policy "Pesquisas populares são públicas para leitura"
  on pesquisas_populares for select using (true);

-- 2) Função: remove a assinatura antiga (que anon podia chamar) e cria a nova
drop function if exists public.registar_pesquisa(text);
drop function if exists public.registar_pesquisa(text, text);

create function public.registar_pesquisa(
  termo_pesquisado text,
  tipo_pesquisa text default 'produtos'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_termo text := lower(trim(coalesce(termo_pesquisado, '')));
  v_tipo text := coalesce(tipo_pesquisa, 'produtos');
begin
  if v_termo = '' or char_length(v_termo) > 100 then
    raise exception 'termo inválido';
  end if;
  if v_tipo not in ('produtos', 'servicos', 'segunda-mao') then
    raise exception 'tipo inválido';
  end if;

  insert into pesquisas_populares (termo, tipo, contagem, atualizado_em)
  values (v_termo, v_tipo, 1, now())
  on conflict (termo, tipo)
  do update set contagem = pesquisas_populares.contagem + 1, atualizado_em = now();
end;
$$;

-- O Supabase dá execute a anon/authenticated por omissão em funções novas,
-- por isso "from public" não chega: revogam-se explicitamente.
revoke all on function public.registar_pesquisa(text, text) from public, anon, authenticated;
grant execute on function public.registar_pesquisa(text, text) to service_role;
