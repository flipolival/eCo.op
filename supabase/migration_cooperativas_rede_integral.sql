-- ============================================================
-- Cooperativas da secção "Cooperativas integrais" do mapa da
-- Rede de Cooperativas Integrais (https://redecoopintegral.org/mapa/,
-- consultado a 12/10/2026), para aparecerem em "Cooperativas registadas".
--
-- Os nomes são exatamente os do mapa (os mesmos que app/api/cooperativas
-- sugere ao registar), para que quem escrever o nome da sua cooperativa
-- fique ligado a estas entradas.
--
-- Informação preenchida a partir do mapa da Rede e, quando faltava,
-- dos sites das próprias cooperativas ou de diretórios públicos.
-- O que não foi encontrado fica vazio (null / {}), para ser completado
-- por quem for membro (Perfil da cooperativa > Editar).
--
-- ATENÇÃO: o email_publico é para onde vão os pedidos de entrada de
-- novos membros (ver api/cooperativa/pedir-entrada). Onde está vazio,
-- os pedidos vão para a equipa eCo.op.
--
-- Seguro de executar mais de uma vez: se a cooperativa já existir,
-- só preenche os campos que estiverem vazios (nunca sobrescreve).
-- Executar no editor SQL do Supabase.
-- ============================================================

with dados (nome, descricao, localidade, email_publico, site, telefone, ramos, ponto) as (
  values
    ('Actyva',
     'Cooperativa integral sem fins lucrativos da Extremadura (Espanha), com foco no setor agroalimentar: formação, produção agroecológica, transformação e comercialização.',
     'Extremadura, Espanha',
     'info@cooperactyva.org',
     'https://www.cooperactyva.org/',
     '+34 927 240 523',
     array['agricola','artesanato','comercializacao','ensino'],
     null::jsonb),

    ('A Geradora',
     'Cooperativa integral de Trancoso (Broca).',
     'Broca, Trancoso',
     null,
     'https://www.facebook.com/a.geradora.coop/',
     null,
     array[]::text[],
     null::jsonb),

    ('Alma Ohanna',
     'Cooperativa integral de Odemira.',
     'Odemira',
     null,
     'https://www.almaohana.pt/',
     null,
     array[]::text[],
     null::jsonb),

    ('Cesta',
     'Cooperativa integral do Porto.',
     'Porto',
     null,
     null,
     null,
     array[]::text[],
     null::jsonb),

    ('CoopAMO - Cooperativa Agricultura e Mar do Oeste',
     'Cooperativa integral de Agricultura e Mar do Oeste, nas Caldas da Rainha.',
     'Caldas da Rainha',
     null,
     null,
     null,
     array['agricola','pescas'],
     null::jsonb),

    ('Cooperativa da Terra',
     'Cooperativa Integral da Terra: economia social local, com apoio técnico e serviços centrais a produtores e pequenos negócios da região de Lagos, Vila do Bispo, Monchique, Aljezur e Odemira.',
     'Colos, Odemira',
     null,
     'https://cooperativadaterra.pt/',
     null,
     array['agricola','artesanato','comercializacao','cultura','ensino','habitacao-construcao','servicos'],
     null::jsonb),

    ('Cooperativa Uma Boa Questão',
     'Rede colaborativa multiterritorial que facilita projetos culturais, sociais, ambientais e educativos. Sede na Quinta da Boa Viagem, Pêra, 2825-837 Trafaria.',
     'Trafaria, Almada',
     null,
     'https://umaboaquestao.pt',
     null,
     array['cultura','ensino','solidariedade-social'],
     null::jsonb),

    ('Coop 99',
     'Cooperativa Integral do Porto: permite formalizar projetos profissionais, produtos ou negócios, com gabinete de apoio e venda direta de produtos e serviços locais.',
     'Rua Calouste Gulbenkian, loja 117, 4050-145 Porto',
     'geral@coop99.pt',
     'https://coop99.pt/',
     '911 194 360',
     array['agricola','comercializacao','consumo','cultura','habitacao-construcao','servicos','solidariedade-social'],
     null::jsonb),

    ('Converge Cooperativa da Cova da Beira',
     'Cooperativa integral para o desenvolvimento sustentável da Cova da Beira: cooperação entre produtores locais, organizações e comunidade, com práticas regenerativas.',
     'Fundão (Cova da Beira)',
     'convergecooperativa@gmail.com',
     'https://covadabeiraconverge.pt/converge-cooperativa-da-cova-da-beira/',
     '962 313 016',
     array['agricola','artesanato','consumo','cultura','ensino','habitacao-construcao','producao-operaria','servicos','solidariedade-social'],
     null::jsonb),

    ('Eira Cooperativa',
     'Projeto embrionário de cooperativa integral.',
     'Soure',
     null,
     'https://cis-soure.pt/#sobre-nos',
     null,
     array[]::text[],
     null::jsonb),

    ('Farol do Colibri',
     'Cooperativa integral de Satão.',
     'Satão',
     null,
     null,
     null,
     array[]::text[],
     null::jsonb),

    ('Minga',
     'Cooperativa Integral Minga, criada em 2015 em Montemor-o-Novo. Gere a Loja Minga e o Espaço Integral.',
     'Montemor-o-Novo',
     'geral@mingamontemor.pt',
     'https://mingamontemor.pt/',
     null,
     array['agricola','comercializacao','habitacao-construcao','servicos'],
     null::jsonb),

    ('Raiz Minhota',
     'Cooperativa integral do Minho.',
     'Minho',
     null,
     'https://www.instagram.com/raiz.minhota',
     null,
     array[]::text[],
     null::jsonb),

    ('Regenerativa',
     'Regenerativa Cooperativa Integral, fundada em 2022 por pessoas do concelho de Odemira para a regeneração ecológica, social, cultural e económica da biorregião de São Luís. Mercearia, café-restaurante e bar.',
     'Espaço Nativa, Garatuja, 7630-445 São Luís (Odemira)',
     'regenerativacoop@gmail.com',
     'https://www.instagram.com/regenerativa_coop_integral/',
     '283 975 050',
     array['consumo','cultura','ensino','servicos'],
     '{"lat": 37.7098, "lng": -8.6567}'::jsonb),

    ('Rizoma',
     'Rizoma Cooperativa Integral: cooperativa multissectorial sem fins lucrativos, sediada no bairro dos Anjos, em Lisboa, com projetos autogeridos de base comunitária.',
     'R. José Estêvão 4B, 1150-202 Lisboa',
     'geral@rizomacoop.pt',
     'https://www.rizomacoop.pt/',
     null,
     array['agricola','artesanato','comercializacao','consumo','cultura','habitacao-construcao','servicos'],
     '{"lat": 38.727626, "lng": -9.137362}'::jsonb),

    ('T''Inspirar',
     'T''Inspirar Cooperativa Integral, em Tomar: cooperativa multissectorial que promove modos de vida sustentáveis, economia circular e solidária e cooperação entre pessoas.',
     'Tomar',
     null,
     'https://tinspirar.org/',
     null,
     array['agricola','artesanato','comercializacao','consumo','cultura','ensino','habitacao-construcao','servicos'],
     null::jsonb)
)
insert into cooperativas (nome, descricao, localidade, email_publico, site, telefone, ramos, ponto)
select nome, descricao, localidade, email_publico, site, telefone, ramos, ponto
from dados
on conflict (nome) do update set
  descricao     = coalesce(nullif(cooperativas.descricao, ''),     excluded.descricao),
  localidade    = coalesce(nullif(cooperativas.localidade, ''),    excluded.localidade),
  email_publico = coalesce(nullif(cooperativas.email_publico, ''), excluded.email_publico),
  site          = coalesce(nullif(cooperativas.site, ''),          excluded.site),
  telefone      = coalesce(nullif(cooperativas.telefone, ''),      excluded.telefone),
  ponto         = coalesce(cooperativas.ponto,                     excluded.ponto),
  ramos         = case when coalesce(array_length(cooperativas.ramos, 1), 0) = 0
                       then excluded.ramos else cooperativas.ramos end;
