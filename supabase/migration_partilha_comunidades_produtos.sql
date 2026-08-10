-- ============================================================
-- Estende ao Mercado a partilha por comunidades e "com o mundo" já
-- existente no Banco de Serviços, Biblioteca de Coisas e Roteiro de
-- Materiais (ver migration_comunidades.sql): um produto/serviço ou
-- artigo em segunda mão passa a poder ser restrito a uma ou mais
-- comunidades de quem publica, em vez de ficar sempre visível a
-- toda a gente.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos add column if not exists partilha_mundo boolean not null default true;
alter table produtos add column if not exists partilha_comunidades uuid[] not null default '{}';

drop policy if exists "Produtos ativos são públicos" on produtos;
create policy "Produtos ativos são públicos"
  on produtos for select
  using (
    ativo = true
    and (
      produtor_id in (select id from produtores where user_id = auth.uid())
      or user_id = auth.uid()
      or (
        (
          visivel_apenas_cooperativa = false
          or public.mesma_cooperativa_confirmada(coalesce((select user_id from produtores where id = produtos.produtor_id), produtos.user_id))
        )
        and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
      )
    )
  );
