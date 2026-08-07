-- ============================================================
-- O Mercado não estava preparado para venda profissional de
-- serviços: faltava a categoria "Serviços" na lista já existente
-- (Fruta e Legumes, Mel, Vinho, etc.), e a quantidade disponível
-- assumia sempre um stock físico — se um produtor deixasse o
-- campo em branco ao publicar um serviço, o produto ficava com
-- 0 unidades e a loja mostrava-o como "esgotado" para sempre.
-- Ver também a lógica associada em app/produtor/dashboard,
-- app/produtor/encomendas e components/FormularioEncomenda, que
-- passam a tratar quantidade_disponivel = null como "sem limite
-- definido" em vez de "esgotado".
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias (nome, slug) values ('Serviços', 'servicos')
on conflict (slug) do nothing;
