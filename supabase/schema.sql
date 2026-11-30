-- ============================================================
-- Esquema da base de dados: Marketplace de Produtores Locais
-- Executar no editor SQL do Supabase (ou psql ligado à tua BD)
-- ============================================================

-- Extensão para gerar UUIDs
create extension if not exists "uuid-ossp";

-- ---------------------------------------------
-- Produtores
-- ---------------------------------------------
create table produtores (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  nome text not null,
  nome_negocio text,
  descricao text,
  localidade text,
  concelho text,
  telefone text,
  email text,
  foto_url text,
  aprovado boolean default false,        -- fica true automaticamente quando a mensalidade é confirmada como paga (ver migration_mensalidades.sql); durante a fase de teste, em que a mensalidade ainda não existe, os triggers de registo/conversão marcam sempre true
  subscricao_ativa boolean default false, -- controlado pelo Stripe billing
  notificar_procura_sem_resultado boolean default false, -- avisa o produtor se alguém procurar um produto que ele não tem
  stripe_customer_id text,
  criado_em timestamptz default now()
);

-- ---------------------------------------------
-- Categorias de produtos
-- ---------------------------------------------
create table categorias (
  id uuid primary key default uuid_generate_v4(),
  nome text not null unique,
  slug text not null unique
);

insert into categorias (nome, slug) values
  ('Fruta e Legumes', 'fruta-legumes'),
  ('Mel e Derivados', 'mel'),
  ('Vinho e Bebidas', 'vinho-bebidas'),
  ('Laticínios e Queijos', 'laticinios'),
  ('Enchidos e Carnes', 'enchidos-carnes'),
  ('Pão e Doçaria', 'pao-docaria'),
  ('Plantas e Flores', 'plantas-flores'),
  ('Artesanato', 'artesanato'),
  ('Segunda Mão', 'segunda-mao'),
  ('Outros', 'outros');

-- ---------------------------------------------
-- Produtos / anúncios
-- ---------------------------------------------
create table produtos (
  id uuid primary key default uuid_generate_v4(),
  produtor_id uuid references produtores(id) on delete cascade not null,
  categoria_id uuid references categorias(id),
  titulo text not null,
  descricao text,
  preco numeric(10,2),
  meio_troca text default 'dinheiro' check (meio_troca in ('boletos', 'dinheiro', 'oferta')),
  preco_boletos numeric(10,2), -- usado quando meio_troca = 'boletos'
  unidade text default 'unidade',   -- ex: kg, unidade, litro, dúzia
  quantidade_disponivel numeric(10,2) default 0,
  info_entrega text,                 -- texto livre: "entrego na zona X" / "só recolha"
  encomenda_min_kg numeric,          -- tamanho mínimo de encomenda
  encomenda_max_kg numeric,          -- tamanho máximo de encomenda
  encomenda_unidade text default 'kg', -- unidade de medida do volume de encomenda: kg, litro, unidade
  fotos text[],                      -- array de URLs de imagens
  ativo boolean default true,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_produtos_categoria on produtos(categoria_id);
create index idx_produtos_produtor on produtos(produtor_id);
create index idx_produtos_ativo on produtos(ativo);

-- ---------------------------------------------
-- Relação produto <-> categorias (muitos-para-muitos)
-- Permite escolher uma ou várias categorias por produto.
-- A coluna produtos.categoria_id mantém-se (categoria "principal",
-- usada para compatibilidade), mas a filtragem/listagem passa a
-- usar esta tabela.
-- ---------------------------------------------
create table produto_categorias (
  produto_id uuid references produtos(id) on delete cascade not null,
  categoria_id uuid references categorias(id) on delete cascade not null,
  primary key (produto_id, categoria_id)
);

create index idx_produto_categorias_produto on produto_categorias(produto_id);
create index idx_produto_categorias_categoria on produto_categorias(categoria_id);

-- Migra a categoria única já existente para a nova tabela de relação
insert into produto_categorias (produto_id, categoria_id)
  select id, categoria_id from produtos where categoria_id is not null
  on conflict do nothing;

-- ---------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------
alter table produtores enable row level security;
alter table produtos enable row level security;

-- Qualquer visitante pode ver produtores aprovados e produtos ativos
create policy "Produtores aprovados são públicos"
  on produtores for select
  using (aprovado = true);

create policy "Produtor ve o proprio registo mesmo nao aprovado"
  on produtores for select
  using (auth.uid() = user_id);

create policy "Produtos ativos são públicos"
  on produtos for select
  using (ativo = true);

-- Um produtor só pode editar o seu próprio registo/produtos
create policy "Produtor edita o próprio perfil"
  on produtores for update
  using (auth.uid() = user_id);

create policy "Produtor cria o próprio registo"
  on produtores for insert
  with check (auth.uid() = user_id);

create policy "Produtor gere os seus produtos"
  on produtos for all
  using (
    produtor_id in (select id from produtores where user_id = auth.uid())
  );

-- A lista de categorias do Mercado é pública de ver; qualquer
-- utilizador com sessão iniciada pode propor uma nova categoria (ex:
-- a partir do formulário "Novo produto/serviço").
alter table categorias enable row level security;

create policy "Categorias do Mercado são públicas para leitura"
  on categorias for select using (true);

create policy "Qualquer utilizador autenticado pode criar categorias do Mercado"
  on categorias for insert
  with check (auth.uid() is not null);

-- Categorias de cada produto são públicas de ver; só o produtor dono
-- do produto é que pode adicionar/remover categorias associadas.
alter table produto_categorias enable row level security;

create policy "Categorias de produtos são públicas"
  on produto_categorias for select using (true);

create policy "Produtor gere as categorias dos seus produtos"
  on produto_categorias for all
  using (
    produto_id in (
      select id from produtos
      where produtor_id in (select id from produtores where user_id = auth.uid())
    )
  );

-- ============================================================
-- Fórum: partilha de informação sobre produtos, agricultura,
-- cooperativismo, etc, entre produtores e consumidores
-- ============================================================

create table forum_categorias (
  id uuid primary key default uuid_generate_v4(),
  nome text not null unique,
  slug text not null unique,
  descricao text
);

insert into forum_categorias (nome, slug, descricao) values
  ('Agricultura', 'agricultura', 'Técnicas, culturas, calendário agrícola, pragas e doenças.'),
  ('Cooperativismo', 'cooperativismo', 'Partilha de recursos, compras em grupo, associativismo local.'),
  ('Produtos e Receitas', 'produtos-receitas', 'Dicas sobre produtos, conservação e ideias de utilização.'),
  ('Apoios e Legislação', 'apoios-legislacao', 'Subsídios, PDR, fiscalidade e burocracia para pequenos produtores.'),
  ('Geral', 'geral', 'Outros assuntos da comunidade.');

create table forum_topicos (
  id uuid primary key default uuid_generate_v4(),
  autor_id uuid references auth.users(id) on delete cascade not null,
  categoria_id uuid references forum_categorias(id),
  titulo text not null,
  conteudo text not null,
  fixado boolean default false,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_forum_topicos_categoria on forum_topicos(categoria_id);

create table forum_respostas (
  id uuid primary key default uuid_generate_v4(),
  topico_id uuid references forum_topicos(id) on delete cascade not null,
  autor_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  criado_em timestamptz default now()
);

create index idx_forum_respostas_topico on forum_respostas(topico_id);

-- Perfil simples para mostrar nome de exibição de qualquer utilizador
-- autenticado (produtor ou consumidor) sem expor a tabela auth.users
create table perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome_exibicao text not null,
  tipo text default 'consumidor',
  foto_url text
);

alter table forum_topicos enable row level security;
alter table forum_respostas enable row level security;
alter table perfis enable row level security;

-- ============================================================
-- Notificações — avisos de novas respostas, comentários, etc.
-- ============================================================

create table notificacoes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null, -- destinatário
  tipo text not null,           -- ex: 'resposta_topico', 'resposta_comentario'
  titulo text not null,
  mensagem text,
  link text,                     -- ex: /forum/<id-do-topico>
  lida boolean default false,
  criado_em timestamptz default now()
);

create index idx_notificacoes_user on notificacoes(user_id);
create index idx_notificacoes_lida on notificacoes(user_id, lida);

alter table notificacoes enable row level security;

create policy "Utilizador vê as suas notificações"
  on notificacoes for select using (auth.uid() = user_id);

create policy "Utilizador marca as suas notificações como lidas"
  on notificacoes for update using (auth.uid() = user_id);

create policy "Utilizador apaga as suas notificações"
  on notificacoes for delete using (auth.uid() = user_id);

-- As notificações só são criadas pelo servidor (service role, que ignora a
-- RLS) — ver /api/notificar. Não há política de insert para o browser.

create policy "Tópicos são públicos"
  on forum_topicos for select using (true);

create policy "Utilizador autenticado cria tópicos"
  on forum_topicos for insert
  with check (auth.uid() = autor_id);

create policy "Autor edita o seu tópico"
  on forum_topicos for update using (auth.uid() = autor_id);

create policy "Autor apaga o seu tópico"
  on forum_topicos for delete using (auth.uid() = autor_id);

create policy "Respostas são públicas"
  on forum_respostas for select using (true);

create policy "Utilizador autenticado responde"
  on forum_respostas for insert
  with check (auth.uid() = autor_id);

create policy "Autor edita a sua resposta"
  on forum_respostas for update using (auth.uid() = autor_id);

create policy "Autor apaga a sua resposta"
  on forum_respostas for delete using (auth.uid() = autor_id);

create policy "Perfis visíveis para quem tem sessão iniciada"
  on perfis for select using (auth.uid() is not null);

-- Escrita: só no próprio perfil. As colunas eh_admin e cooperativa_* são
-- protegidas por trigger em migration_proteger_colunas_perfis.sql.
create policy "Utilizador cria o próprio perfil"
  on perfis for insert with check (auth.uid() = user_id);

create policy "Utilizador atualiza o próprio perfil"
  on perfis for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Utilizador apaga o próprio perfil"
  on perfis for delete using (auth.uid() = user_id);

-- ============================================================
-- Encomendas — pedidos feitos por consumidores/negócios aos produtores
-- ============================================================

create table encomendas (
  id uuid primary key default uuid_generate_v4(),
  produto_id uuid references produtos(id) on delete cascade not null,
  produtor_id uuid references produtores(id) on delete cascade not null,
  comprador_id uuid references auth.users(id) on delete cascade not null,
  quantidade numeric(10,2) not null,
  mensagem text,
  estado text default 'pendente', -- pendente, confirmada, entregue, cancelada
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_encomendas_produtor on encomendas(produtor_id);
create index idx_encomendas_comprador on encomendas(comprador_id);

alter table encomendas enable row level security;

create policy "Produtor vê as encomendas recebidas"
  on encomendas for select
  using (produtor_id in (select id from produtores where user_id = auth.uid()));

create policy "Comprador vê as suas encomendas"
  on encomendas for select
  using (auth.uid() = comprador_id);

create policy "Utilizador autenticado faz encomendas"
  on encomendas for insert
  with check (auth.uid() = comprador_id);

create policy "Produtor atualiza o estado das encomendas recebidas"
  on encomendas for update
  using (produtor_id in (select id from produtores where user_id = auth.uid()));

create policy "Comprador cancela a sua encomenda"
  on encomendas for update
  using (auth.uid() = comprador_id);

-- ============================================================
-- Comentários de produtores sobre consumidores/negócios
-- Só é permitido comentar quem já fez uma encomenda ao produtor.
-- ============================================================

create table comentarios_utilizador (
  id uuid primary key default uuid_generate_v4(),
  autor_produtor_id uuid references produtores(id) on delete cascade not null,
  utilizador_id uuid references auth.users(id) on delete cascade not null,
  comentario text not null,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now(),
  unique (autor_produtor_id, utilizador_id)
);

create index idx_comentarios_utilizador_alvo on comentarios_utilizador(utilizador_id);

alter table comentarios_utilizador enable row level security;

create policy "Comentários sobre utilizadores são públicos"
  on comentarios_utilizador for select using (true);

create policy "Produtor comenta clientes com quem já teve encomendas"
  on comentarios_utilizador for insert
  with check (
    autor_produtor_id in (select id from produtores where user_id = auth.uid())
    and exists (
      select 1 from encomendas
      where encomendas.produtor_id = comentarios_utilizador.autor_produtor_id
      and encomendas.comprador_id = comentarios_utilizador.utilizador_id
    )
  );

create policy "Produtor edita o seu comentário sobre um cliente"
  on comentarios_utilizador for update
  using (autor_produtor_id in (select id from produtores where user_id = auth.uid()));

create policy "Produtor apaga o seu comentário sobre um cliente"
  on comentarios_utilizador for delete
  using (autor_produtor_id in (select id from produtores where user_id = auth.uid()));

-- ============================================================
-- Banco de Boletos — banco de tempo: trocar serviços por "boletos"
-- (moeda interna que perde 1% de valor a cada 24h, para incentivar
-- a circulação em vez da acumulação)
-- ============================================================

create table boletos_carteiras (
  user_id uuid primary key references auth.users(id) on delete cascade,
  saldo numeric(10,4) not null default 100, -- saldo inicial de boas-vindas
  constraint saldo_minimo_check check (saldo >= -10), -- limite de crédito mínimo (= SALDO_MINIMO em lib/boletos.ts)
  atualizado_em timestamptz not null default now()
);

alter table boletos_carteiras enable row level security;

create policy "Carteiras são visíveis para gerir trocas"
  on boletos_carteiras for select using (true);

create policy "Utilizador cria a própria carteira"
  on boletos_carteiras for insert with check (auth.uid() = user_id);

create policy "Utilizador atualiza a própria carteira"
  on boletos_carteiras for update using (true);

create table boletos_servicos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null, -- ex: criancas, idosos, animais, aulas, jardinagem, informatica, outro
  descricao text,
  boletos_por_hora numeric(10,2) default 10, -- valor fixo: 10 boletos/hora para todos os serviços
  disponibilidade_horas integer default 0,   -- horas disponíveis por semana
  disponibilidade_minutos integer default 0, -- minutos disponíveis por semana (0-59)
  ativo boolean default true,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_boletos_servicos_user on boletos_servicos(user_id);

alter table boletos_servicos enable row level security;

create policy "Serviços ativos são públicos"
  on boletos_servicos for select using (true);

create policy "Utilizador gere os seus serviços"
  on boletos_servicos for all using (auth.uid() = user_id);

-- Calendário semanal de disponibilidade por serviço
-- dia_semana: 0 = domingo, 1 = segunda, ..., 6 = sábado
create table boletos_disponibilidade (
  id uuid primary key default uuid_generate_v4(),
  servico_id uuid references boletos_servicos(id) on delete cascade not null,
  dia_semana integer not null check (dia_semana between 0 and 6),
  hora_inicio time not null,
  hora_fim time not null
);

create index idx_boletos_disponibilidade_servico on boletos_disponibilidade(servico_id);

alter table boletos_disponibilidade enable row level security;

create policy "Disponibilidade é pública"
  on boletos_disponibilidade for select using (true);

create policy "Utilizador gere a disponibilidade dos seus serviços"
  on boletos_disponibilidade for all
  using (servico_id in (select id from boletos_servicos where user_id = auth.uid()));

-- ============================================================
-- Biblioteca de Coisas — empréstimo de ferramentas e objetos entre
-- utilizadores, com taxa de desgaste opcional cobrada em boletos
-- ============================================================

create table biblioteca_itens (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null, -- ex: ferramentas, jardim, cozinha, eletronica, desporto, outro
  descricao text,
  taxa_desgaste numeric(10,2) default 0, -- boletos cobrados (valor unitário, conforme tipo_taxa)
  tipo_taxa text default 'total' check (tipo_taxa in ('total', 'dia', 'semana', 'mes')),
  disponivel boolean default true,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_biblioteca_itens_user on biblioteca_itens(user_id);

alter table biblioteca_itens enable row level security;

create policy "Itens são públicos"
  on biblioteca_itens for select using (true);

create policy "Utilizador gere os seus itens"
  on biblioteca_itens for all using (auth.uid() = user_id);

create table biblioteca_emprestimos (
  id uuid primary key default uuid_generate_v4(),
  item_id uuid references biblioteca_itens(id) on delete cascade not null,
  dono_id uuid references auth.users(id) on delete cascade not null,
  requisitante_id uuid references auth.users(id) on delete cascade not null,
  data_inicio date,
  data_prevista_devolucao date,
  mensagem text,
  taxa_desgaste numeric(10,2) default 0, -- custo total já calculado no momento do pedido
  estado text default 'pendente', -- pendente, aceite, emprestado, devolvido, cancelada
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_biblioteca_emprestimos_dono on biblioteca_emprestimos(dono_id);
create index idx_biblioteca_emprestimos_requisitante on biblioteca_emprestimos(requisitante_id);

alter table biblioteca_emprestimos enable row level security;

create policy "Participantes veem o empréstimo"
  on biblioteca_emprestimos for select
  using (auth.uid() = dono_id or auth.uid() = requisitante_id);

create policy "Utilizador autenticado pede um empréstimo"
  on biblioteca_emprestimos for insert
  with check (auth.uid() = requisitante_id);

create policy "Participantes atualizam o estado do empréstimo"
  on biblioteca_emprestimos for update
  using (auth.uid() = dono_id or auth.uid() = requisitante_id);

create table boletos_trocas (
  id uuid primary key default uuid_generate_v4(),
  servico_id uuid references boletos_servicos(id) on delete cascade not null,
  prestador_id uuid references auth.users(id) on delete cascade not null,
  solicitante_id uuid references auth.users(id) on delete cascade not null,
  horas numeric(10,2) not null,
  mensagem text,
  estado text default 'pendente', -- pendente, aceite, concluida, cancelada
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index idx_boletos_trocas_prestador on boletos_trocas(prestador_id);
create index idx_boletos_trocas_solicitante on boletos_trocas(solicitante_id);

alter table boletos_trocas enable row level security;

create policy "Participantes veem a troca"
  on boletos_trocas for select
  using (auth.uid() = prestador_id or auth.uid() = solicitante_id);

create policy "Utilizador autenticado pede uma troca"
  on boletos_trocas for insert
  with check (auth.uid() = solicitante_id);

create policy "Participantes atualizam o estado da troca"
  on boletos_trocas for update
  using (auth.uid() = prestador_id or auth.uid() = solicitante_id);

create table boletos_transacoes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  troca_id uuid references boletos_trocas(id) on delete set null,
  tipo text not null, -- credito, debito, bonus_inicial, depreciacao
  valor numeric(10,4) not null,
  descricao text,
  criado_em timestamptz default now()
);

create index idx_boletos_transacoes_user on boletos_transacoes(user_id);

alter table boletos_transacoes enable row level security;

create policy "Utilizador vê as suas transações"
  on boletos_transacoes for select using (auth.uid() = user_id);

create policy "Sistema regista transações"
  on boletos_transacoes for insert with check (true);
