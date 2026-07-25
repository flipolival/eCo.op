-- ============================================================
-- Permite marcar um produto, serviço, item da biblioteca, ou
-- material do roteiro como "visível apenas para a minha
-- cooperativa" — só aparece para quem for um membro CONFIRMADO da
-- mesma cooperativa que quem publicou. Quem publicou continua
-- sempre a ver o que é seu (via as políticas "gere os seus X" já
-- existentes), e os administradores não têm acesso especial aqui
-- (é só uma questão de visibilidade entre membros, não moderação).
-- ============================================================

alter table produtos add column if not exists visivel_apenas_cooperativa boolean not null default false;
alter table boletos_servicos add column if not exists visivel_apenas_cooperativa boolean not null default false;
alter table biblioteca_itens add column if not exists visivel_apenas_cooperativa boolean not null default false;
alter table materiais_circulares add column if not exists visivel_apenas_cooperativa boolean not null default false;

-- Função auxiliar: verdadeiro se quem está a ver (auth.uid()) for um
-- membro confirmado da mesma cooperativa que o utilizador dado.
create or replace function public.mesma_cooperativa_confirmada(dono_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.perfis a
    join public.perfis b on lower(a.cooperativa_nome) = lower(b.cooperativa_nome)
    where a.user_id = auth.uid()
      and b.user_id = dono_id
      and a.cooperativa_confirmada = true
      and b.cooperativa_confirmada = true
      and a.cooperativa_nome is not null
  );
$$;

drop policy if exists "Produtos ativos são públicos" on produtos;
create policy "Produtos ativos são públicos"
  on produtos for select
  using (
    ativo = true
    and (
      visivel_apenas_cooperativa = false
      or produtor_id in (select id from produtores where user_id = auth.uid())
      or public.mesma_cooperativa_confirmada((select user_id from produtores where id = produtos.produtor_id))
    )
  );

drop policy if exists "Serviços ativos são públicos" on boletos_servicos;
create policy "Serviços ativos são públicos"
  on boletos_servicos for select
  using (
    visivel_apenas_cooperativa = false
    or user_id = auth.uid()
    or public.mesma_cooperativa_confirmada(user_id)
  );

drop policy if exists "Itens são públicos" on biblioteca_itens;
create policy "Itens são públicos"
  on biblioteca_itens for select
  using (
    visivel_apenas_cooperativa = false
    or user_id = auth.uid()
    or public.mesma_cooperativa_confirmada(user_id)
  );

drop policy if exists "Materiais da cadeia circular são públicos para leitura" on materiais_circulares;
create policy "Materiais da cadeia circular são públicos para leitura"
  on materiais_circulares for select
  using (
    visivel_apenas_cooperativa = false
    or user_id = auth.uid()
    or public.mesma_cooperativa_confirmada(user_id)
  );
