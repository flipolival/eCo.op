-- ============================================================
-- Dados de teste para e2e/detalhes.spec.ts
--
-- O teste abre duas páginas com ids fixos e procura um texto em cada uma:
--   /produtos/00000000-0000-4000-8000-0000000000a2   -> "Mel E2E"
--   /forum/00000000-0000-4000-8000-0000000000a3      -> "Topico E2E"
-- Se estas linhas não existirem, a página mostra "Produto não encontrado"
-- (o produto responde 200 na mesma) e o teste falha à espera do texto.
--
-- Executar no editor SQL do Supabase do projeto de TESTE (nunca no de
-- produção: cria um produtor, um produto, uma categoria e um tópico de
-- exemplo). É idempotente: pode correr-se mais do que uma vez.
-- Requer pelo menos um utilizador em auth.users (por exemplo, a conta
-- E2E_CONSUMIDOR_EMAIL), que fica como autor do tópico.
-- ============================================================

-- Produtor de teste (aprovado, sem conta associada)
insert into produtores (id, user_id, nome, nome_negocio, descricao, localidade, aprovado)
values (
  '00000000-0000-4000-8000-0000000000a1',
  null,
  'Produtor E2E',
  'Apiário E2E',
  'Produtor de exemplo para os testes automáticos.',
  'Localidade E2E',
  true
)
on conflict (id) do update set aprovado = true;

-- Produto "Mel E2E": ativo, público e sem restrição de cooperativa
insert into produtos (
  id, produtor_id, user_id, titulo, descricao, preco, meio_troca, unidade,
  quantidade_disponivel, ativo, segunda_mao, aceita_dinheiro, aceita_boletos,
  eh_doacao, visivel_apenas_cooperativa, partilha_mundo
)
values (
  '00000000-0000-4000-8000-0000000000a2',
  '00000000-0000-4000-8000-0000000000a1',
  null,
  'Mel E2E',
  'Produto de exemplo para os testes automáticos.',
  5.00,
  'dinheiro',
  'unidade',
  10,
  true,
  false,
  true,
  false,
  false,
  false,
  true
)
on conflict (id) do update set ativo = true, titulo = excluded.titulo;

-- Categoria e tópico do fórum "Topico E2E" (público: sem comunidade nem cooperativa)
insert into forum_categorias (id, nome, slug, descricao)
values (
  '00000000-0000-4000-8000-0000000000a4',
  'E2E',
  'e2e',
  'Categoria de exemplo para os testes automáticos.'
)
on conflict (id) do nothing;

do $$
declare
  v_autor uuid;
begin
  select id into v_autor from auth.users order by created_at limit 1;
  if v_autor is null then
    raise exception 'Não há nenhum utilizador em auth.users: cria primeiro a conta de teste (E2E_CONSUMIDOR_EMAIL) e volta a correr este script.';
  end if;

  insert into forum_topicos (id, autor_id, categoria_id, titulo, conteudo)
  values (
    '00000000-0000-4000-8000-0000000000a3',
    v_autor,
    '00000000-0000-4000-8000-0000000000a4',
    'Topico E2E',
    'Tópico de exemplo para os testes automáticos.'
  )
  on conflict (id) do nothing;
end $$;

-- ------------------------------------------------------------
-- Para remover estes dados de teste:
--   delete from forum_topicos   where id = '00000000-0000-4000-8000-0000000000a3';
--   delete from forum_categorias where id = '00000000-0000-4000-8000-0000000000a4';
--   delete from produtos        where id = '00000000-0000-4000-8000-0000000000a2';
--   delete from produtores      where id = '00000000-0000-4000-8000-0000000000a1';
-- ------------------------------------------------------------
