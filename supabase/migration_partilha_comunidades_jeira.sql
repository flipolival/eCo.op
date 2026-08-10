-- ============================================================
-- Estende às Ajudadas a mesma partilha por várias comunidades e
-- "com o mundo" já usada no Mercado, Banco de Serviços, Biblioteca
-- de Coisas e Roteiro de Materiais — em vez de uma ajudada só poder
-- pertencer a uma única comunidade (comunidade_id), passa a poder
-- ser partilhada com várias, ou com o mundo.
--
-- A coluna "comunidade_id" fica na tabela (não é preciso removê-la)
-- mas deixa de ser usada pela aplicação; os dados existentes são
-- copiados para "partilha_comunidades" para não perder nada.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists partilha_mundo boolean not null default true;
alter table jeira_projetos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table jeira_projetos add column if not exists visivel_apenas_cooperativa boolean not null default false;

update jeira_projetos
set partilha_mundo = false,
    partilha_comunidades = array[comunidade_id]
where comunidade_id is not null and partilha_comunidades = '{}';

create or replace function public.jeira_projeto_visivel_por_id(p_projeto_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.jeira_projetos p
    where p.id = p_projeto_id
      and (
        p.criado_por = auth.uid()
        or (
          (p.visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(p.criado_por))
          and (p.partilha_mundo = true or public.utilizador_em_alguma_comunidade(p.partilha_comunidades))
        )
      )
  );
$$;

drop policy if exists "Projetos de jeira visíveis conforme a comunidade" on jeira_projetos;
create policy "Projetos de jeira visíveis conforme a comunidade"
  on jeira_projetos for select
  using (
    criado_por = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(criado_por))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );
