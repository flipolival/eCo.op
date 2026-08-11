-- ============================================================
-- Os separadores "Serviços" e "2ª mão" do Mercado só tinham uma
-- categoria cada (a categoria "coringa" com o mesmo nome), o que
-- obrigava a escolher sempre essa única opção ao publicar. Esta
-- migração acrescenta uma coluna "tipo" à tabela categorias, para
-- classificar cada categoria pelo separador a que pertence
-- (produtos / serviços / 2ª mão) sem depender de heurísticas pelo
-- nome, e semeia várias categorias novas em Serviços e 2ª mão,
-- inspiradas em plataformas semelhantes (OLX/Vinted para 2ª mão,
-- Fixando/TaskRabbit para serviços).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table categorias add column if not exists tipo text;

update categorias set tipo = 'servicos' where slug = 'servicos';
update categorias set tipo = 'segunda-mao' where slug = 'segunda-mao';
update categorias set tipo = 'produtos' where tipo is null;

insert into categorias (nome, slug, tipo) values
  ('Roupa e calçado', 'roupa-calcado', 'segunda-mao'),
  ('Móveis e decoração', 'moveis-decoracao', 'segunda-mao'),
  ('Eletrónica e informática', 'eletronica-informatica-2mao', 'segunda-mao'),
  ('Eletrodomésticos', 'eletrodomesticos', 'segunda-mao'),
  ('Livros, filmes e música', 'livros-filmes-musica', 'segunda-mao'),
  ('Desporto e lazer', 'desporto-lazer', 'segunda-mao'),
  ('Bebé e criança', 'bebe-crianca', 'segunda-mao'),
  ('Veículos e acessórios', 'veiculos-acessorios', 'segunda-mao'),
  ('Ferramentas e bricolage', 'ferramentas-bricolage-2mao', 'segunda-mao'),
  ('Antiguidades e coleções', 'antiguidades-coleccoes', 'segunda-mao'),
  ('Limpeza', 'limpeza', 'servicos'),
  ('Reparações e bricolage', 'reparacoes-bricolage', 'servicos'),
  ('Explicações e aulas', 'explicacoes-aulas', 'servicos'),
  ('Beleza e bem-estar', 'beleza-bem-estar', 'servicos'),
  ('Transportes e mudanças', 'transportes-mudancas', 'servicos'),
  ('Jardinagem', 'jardinagem-servicos', 'servicos'),
  ('Cuidado de crianças e idosos', 'cuidado-criancas-idosos', 'servicos'),
  ('Cuidado de animais', 'cuidado-animais', 'servicos'),
  ('Informática e tecnologia', 'informatica-tecnologia', 'servicos'),
  ('Eventos e catering', 'eventos-catering', 'servicos')
on conflict (slug) do nothing;
