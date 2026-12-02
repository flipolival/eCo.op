-- ============================================================
-- Esquema COMPLETO da base de dados da eCo.op (estado a 30/11/2026)
--
-- Executar de uma só vez no editor SQL do Supabase, numa base NOVA
-- (vazia). Contém o esquema inicial seguido de todas as migrações, pela
-- ordem em que foram escritas, já com as correções de segurança
-- (por exemplo, as políticas permissivas antigas de boletos_carteiras e
-- boletos_transacoes são substituídas por migration_boletos_transferencia_segura
-- e o UPDATE aberto de avisos_produtos é retirado no fim).
--
-- Não executar numa base que já tem dados ou que já correu estas migrações:
-- numa base existente corre-se apenas a migração em falta.
--
-- Deixadas de fora de propósito (já incluídas no esquema inicial ou
-- alternativas que não se somam):
--   migration_saldo_inicial_e_limite.sql        (limite e saldo inicial já estão no esquema inicial)
--   migration_restringir_perfis_publicos.sql    (política de perfis já está no esquema inicial)
--   migration_ajustar_saldo_e_unificar_limite.sql (alternativa a unificar_limite_saldo; perdoa dívida)
--   diagnostico_limite_saldo.sql                (só consulta)
--
-- Estrutura: PARTE 1 = esquema inicial; PARTE 2 = migrações, cada uma
-- assinalada por "MIGRAÇÃO: <ficheiro>".
-- Ao criar uma migração nova, acrescenta-a no fim deste ficheiro.
-- ============================================================

-- ############################################################
-- PARTE 1: ESQUEMA INICIAL
-- ############################################################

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
-- protegidas pelo trigger trg_proteger_colunas_perfis (secção
-- "migration_proteger_colunas_perfis.sql", no fim deste ficheiro).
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

-- (Sem políticas de INSERT/UPDATE para o cliente: as carteiras só são
-- alteradas pelas funções seguras de migration_boletos_transferencia_segura.)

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

-- (Sem política de INSERT para o cliente: as transações só são registadas
-- pelas funções seguras de migration_boletos_transferencia_segura.)

-- ############################################################
-- PARTE 2: MIGRAÇÕES
-- ############################################################

-- ============================================================
-- MIGRAÇÃO: migration_atualizar_limite_saldo.sql
-- ============================================================
-- ============================================================
-- Atualiza o limite mínimo de saldo de -100 para -10 boletos.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_carteiras drop constraint if exists saldo_minimo_check;
alter table boletos_carteiras add constraint saldo_minimo_check check (saldo >= -10);

-- ============================================================
-- MIGRAÇÃO: migration_avisos_produtos.sql
-- ============================================================
-- ============================================================
-- Guarda os termos que os utilizadores procuraram e não
-- encontraram, para aparecerem numa lista pública ("produtos
-- pedidos"). Os produtores podem marcar um termo como agora
-- disponível, o que notifica quem o pediu e mantém o termo
-- visível na lista (como "disponível") durante 30 dias.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists avisos_produtos (
  id uuid primary key default uuid_generate_v4(),
  termo text not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  estado text not null default 'pendente', -- pendente, disponivel
  marcado_disponivel_por uuid references auth.users(id) on delete set null,
  marcado_disponivel_em timestamptz,
  criado_em timestamptz default now()
);

create index if not exists idx_avisos_produtos_termo on avisos_produtos(termo);
create index if not exists idx_avisos_produtos_estado on avisos_produtos(estado);

alter table avisos_produtos enable row level security;

drop policy if exists "Avisos de produtos são públicos para leitura" on avisos_produtos;
create policy "Avisos de produtos são públicos para leitura"
  on avisos_produtos for select using (true);

drop policy if exists "Utilizador autenticado cria o seu próprio aviso" on avisos_produtos;
create policy "Utilizador autenticado cria o seu próprio aviso"
  on avisos_produtos for insert
  with check (auth.uid() = user_id);

-- Sem política de UPDATE: marcar um aviso como disponível faz-se no servidor
-- (/api/marcar-produto-disponivel, service role).
drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;

-- ============================================================
-- MIGRAÇÃO: migration_categorias_servicos_biblioteca.sql
-- ============================================================
-- ============================================================
-- Até agora as categorias do Banco de Serviços e da Biblioteca
-- de Coisas estavam fixas no código (arrays hardcoded), sem
-- forma de o utilizador acrescentar novas. Esta migração cria
-- as tabelas correspondentes, já semeadas com as categorias
-- atuais, para que o botão "+ Nova categoria" possa gravar lá.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists categorias_servicos (
  valor text primary key,
  nome text not null
);

alter table categorias_servicos enable row level security;

drop policy if exists "Categorias de serviços são públicas para leitura" on categorias_servicos;
create policy "Categorias de serviços são públicas para leitura"
  on categorias_servicos for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias de serviços" on categorias_servicos;
create policy "Qualquer utilizador autenticado pode criar categorias de serviços"
  on categorias_servicos for insert
  with check (auth.uid() is not null);

insert into categorias_servicos (valor, nome) values
  ('criancas', 'Cuidar de crianças'),
  ('idosos', 'Cuidar de idosos'),
  ('animais', 'Cuidar de animais'),
  ('aulas', 'Aulas / explicações'),
  ('jardinagem', 'Jardinagem'),
  ('informatica', 'Informática'),
  ('outro', 'Outro')
on conflict (valor) do nothing;

create table if not exists categorias_biblioteca (
  valor text primary key,
  nome text not null
);

alter table categorias_biblioteca enable row level security;

drop policy if exists "Categorias da biblioteca são públicas para leitura" on categorias_biblioteca;
create policy "Categorias da biblioteca são públicas para leitura"
  on categorias_biblioteca for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias da biblioteca" on categorias_biblioteca;
create policy "Qualquer utilizador autenticado pode criar categorias da biblioteca"
  on categorias_biblioteca for insert
  with check (auth.uid() is not null);

insert into categorias_biblioteca (valor, nome) values
  ('ferramentas', 'Ferramentas'),
  ('jardim', 'Jardim'),
  ('cozinha', 'Cozinha'),
  ('eletronica', 'Eletrónica'),
  ('desporto', 'Desporto'),
  ('outro', 'Outro')
on conflict (valor) do nothing;

-- ============================================================
-- MIGRAÇÃO: migration_comentarios_produtor.sql
-- ============================================================
-- ============================================================
-- Cria a tabela "comentarios_produtor" (avaliações de
-- consumidores/negócios sobre produtores), usada em
-- components/AvaliacoesProdutor.tsx e app/perfil/comentarios —
-- não existia no schema (bug: falhava em runtime).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists comentarios_produtor (
  id uuid primary key default uuid_generate_v4(),
  produtor_id uuid references produtores(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  comentario text not null,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now(),
  unique (produtor_id, user_id)
);

create index if not exists idx_comentarios_produtor_alvo on comentarios_produtor(produtor_id);

alter table comentarios_produtor enable row level security;

drop policy if exists "Comentários sobre produtores são públicos" on comentarios_produtor;
create policy "Comentários sobre produtores são públicos"
  on comentarios_produtor for select using (true);

drop policy if exists "Utilizador autenticado comenta um produtor" on comentarios_produtor;
create policy "Utilizador autenticado comenta um produtor"
  on comentarios_produtor for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu comentário sobre um produtor" on comentarios_produtor;
create policy "Autor edita o seu comentário sobre um produtor"
  on comentarios_produtor for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu comentário sobre um produtor" on comentarios_produtor;
create policy "Autor apaga o seu comentário sobre um produtor"
  on comentarios_produtor for delete
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_criacao_carteiras.sql
-- ============================================================
-- ============================================================
-- Corrige um bug: ao concluir uma troca no Banco de Serviços ou
-- aceitar um empréstimo na Biblioteca, o sistema tenta criar a
-- carteira de boletos da OUTRA pessoa (se for a primeira vez que
-- ela recebe boletos). A política de insert anterior só permitia
-- criar a própria carteira, o que bloqueava esta criação e fazia
-- com que os boletos ganhos nunca ficassem corretamente
-- registados no saldo/histórico de quem prestou o serviço ou
-- emprestou o item.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador cria a própria carteira" on boletos_carteiras;

drop policy if exists "Carteiras podem ser criadas ao concluir uma transação" on boletos_carteiras;
-- (Já não se recria: as carteiras são criadas pelas funções seguras.)

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_troca_id_transacoes.sql
-- ============================================================
-- ============================================================
-- Corrige um bug em que as transações de boletos originadas no
-- Mercado (compra de produtos) nunca ficavam registadas no
-- histórico. A coluna 'troca_id' de boletos_transacoes tinha uma
-- referência de chave estrangeira que só aceitava IDs da tabela
-- boletos_trocas — mas as compras do Mercado usam o ID da tabela
-- 'encomendas', que não existe ali. Isso fazia a inserção da
-- transação falhar silenciosamente (o saldo mudava, mas o
-- histórico ficava incompleto).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_transacoes drop constraint if exists boletos_transacoes_troca_id_fkey;

-- ============================================================
-- MIGRAÇÃO: migration_mensagens.sql
-- ============================================================
-- ============================================================
-- Cria a funcionalidade de mensagens diretas entre utilizadores.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists mensagens (
  id uuid primary key default uuid_generate_v4(),
  remetente_id uuid references auth.users(id) on delete cascade not null,
  destinatario_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  lida boolean default false,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_remetente on mensagens(remetente_id);
create index if not exists idx_mensagens_destinatario on mensagens(destinatario_id);

alter table mensagens enable row level security;

drop policy if exists "Utilizador vê as mensagens que enviou ou recebeu" on mensagens;
create policy "Utilizador vê as mensagens que enviou ou recebeu"
  on mensagens for select
  using (auth.uid() = remetente_id or auth.uid() = destinatario_id);

drop policy if exists "Utilizador autenticado envia mensagens" on mensagens;
create policy "Utilizador autenticado envia mensagens"
  on mensagens for insert
  with check (auth.uid() = remetente_id);

drop policy if exists "Destinatário marca mensagens como lidas" on mensagens;
create policy "Destinatário marca mensagens como lidas"
  on mensagens for update
  using (auth.uid() = destinatario_id);

-- Nova categoria de notificação para mensagens diretas (separada do
-- fórum, que já tinha a sua própria categoria). Cria a tabela de
-- preferências primeiro, caso a migração correspondente ainda não
-- tenha sido corrida (torna esta migração independente da ordem).
create table if not exists preferencias_notificacoes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pedidos boolean not null default true,
  encomendas_trocas boolean not null default true,
  forum boolean not null default true,
  comentarios boolean not null default true,
  email_ativado boolean not null default false,
  atualizado_em timestamptz default now()
);

alter table preferencias_notificacoes enable row level security;

drop policy if exists "Utilizador vê as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador vê as suas próprias preferências de notificação"
  on preferencias_notificacoes for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador cria as suas próprias preferências de notificação"
  on preferencias_notificacoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador atualiza as suas próprias preferências de notificação"
  on preferencias_notificacoes for update
  using (auth.uid() = user_id);

alter table preferencias_notificacoes add column if not exists mensagens boolean not null default true;

-- ============================================================
-- MIGRAÇÃO: migration_anexos_mensagens.sql
-- ============================================================
-- ============================================================
-- Permite anexar um ficheiro (até 5MB, imagem ou outro) às
-- mensagens diretas, tal como já acontece no fórum. As imagens
-- coladas/arrastadas diretamente no corpo da mensagem já
-- funcionam via a sintaxe ![imagem](url) dentro de 'conteudo',
-- reaproveitando o mesmo bucket 'forum-anexos'.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table mensagens add column if not exists anexo_url text;
alter table mensagens add column if not exists anexo_nome text;
alter table mensagens add column if not exists anexo_tipo text;

-- ============================================================
-- MIGRAÇÃO: migration_cadeia_circular.sql
-- ============================================================
-- ============================================================
-- Nova secção "Cadeia Circular": fomento da economia circular,
-- desde a matéria-prima (doada ou vendida a valores baixos) até
-- à transformação, distribuição, consumo e reutilização de
-- resíduos, ligando pessoas ao longo de toda a cadeia.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists materiais_circulares (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  etapa text not null, -- materia_prima, transformacao, distribuicao, consumo, reutilizacao
  tipo_oferta text not null default 'doacao', -- doacao, venda
  preco numeric(10,2),
  quantidade numeric(10,2),
  unidade text default 'kg',
  descricao text,
  localidade text,
  regiao jsonb, -- polígono desenhado no mapa (mesmo formato usado em produtos/produtores)
  origem_id uuid references materiais_circulares(id) on delete set null, -- publicação anterior da cadeia de onde este material veio
  ativo boolean not null default true,
  criado_em timestamptz default now()
);

create index if not exists idx_materiais_circulares_etapa on materiais_circulares(etapa);
create index if not exists idx_materiais_circulares_user on materiais_circulares(user_id);

-- Caso a tabela já exista de uma versão anterior desta migração, garante
-- que as colunas novas (região e ligação em cadeia) ficam lá na mesma.
alter table materiais_circulares add column if not exists regiao jsonb;
alter table materiais_circulares add column if not exists origem_id uuid references materiais_circulares(id) on delete set null;

-- Formas de pagamento independentes, igual ao formulário de produtos do
-- Mercado (1 € = 1 boleto): aceitar dinheiro e/ou boletos, ou ser doação
-- (o que exclui as outras duas).
alter table materiais_circulares add column if not exists aceita_dinheiro boolean not null default true;
alter table materiais_circulares add column if not exists aceita_boletos boolean not null default false;
alter table materiais_circulares add column if not exists eh_doacao boolean not null default false;

update materiais_circulares set
  eh_doacao = (tipo_oferta = 'doacao'),
  aceita_dinheiro = (tipo_oferta = 'venda'),
  aceita_boletos = false
where tipo_oferta is not null and eh_doacao is distinct from true and aceita_dinheiro is distinct from true;

-- Pedidos/trocas de materiais da Cadeia Circular, com o mesmo fluxo de
-- aceitar -> marcar entregue -> o beneficiário confirmar receção (só aí
-- os boletos mudam de dono, se for esse o método de pagamento escolhido).
create table if not exists trocas_circulares (
  id uuid primary key default uuid_generate_v4(),
  material_id uuid references materiais_circulares(id) on delete cascade not null,
  solicitante_id uuid references auth.users(id) on delete cascade not null,
  publicador_id uuid references auth.users(id) on delete cascade not null,
  quantidade numeric(10,2),
  metodo_pagamento text not null check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao')),
  mensagem text,
  estado text not null default 'pendente', -- pendente, aceite, aguarda_confirmacao, concluida, cancelada
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

create index if not exists idx_trocas_circulares_solicitante on trocas_circulares(solicitante_id);
create index if not exists idx_trocas_circulares_publicador on trocas_circulares(publicador_id);

alter table trocas_circulares enable row level security;

drop policy if exists "Participantes veem as suas trocas circulares" on trocas_circulares;
create policy "Participantes veem as suas trocas circulares"
  on trocas_circulares for select
  using (auth.uid() = solicitante_id or auth.uid() = publicador_id);

drop policy if exists "Utilizador autenticado pede uma troca circular" on trocas_circulares;
create policy "Utilizador autenticado pede uma troca circular"
  on trocas_circulares for insert
  with check (auth.uid() = solicitante_id);

drop policy if exists "Participantes atualizam a sua troca circular" on trocas_circulares;
create policy "Participantes atualizam a sua troca circular"
  on trocas_circulares for update
  using (auth.uid() = solicitante_id or auth.uid() = publicador_id);

alter table materiais_circulares enable row level security;

drop policy if exists "Materiais da cadeia circular são públicos para leitura" on materiais_circulares;
create policy "Materiais da cadeia circular são públicos para leitura"
  on materiais_circulares for select using (true);

drop policy if exists "Utilizador autenticado publica os seus materiais" on materiais_circulares;
create policy "Utilizador autenticado publica os seus materiais"
  on materiais_circulares for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza os seus próprios materiais" on materiais_circulares;
create policy "Utilizador atualiza os seus próprios materiais"
  on materiais_circulares for update
  using (auth.uid() = user_id);

drop policy if exists "Utilizador elimina os seus próprios materiais" on materiais_circulares;
create policy "Utilizador elimina os seus próprios materiais"
  on materiais_circulares for delete
  using (auth.uid() = user_id);

-- Nova categoria de notificação, desligada por omissão (segue o mesmo
-- padrão das outras novidades da comunidade).
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares boolean not null default false;

-- ============================================================
-- MIGRAÇÃO: migration_fotos_servicos_biblioteca_circular.sql
-- ============================================================
-- ============================================================
-- Permite adicionar uma imagem ao publicar um serviço, um item da
-- Biblioteca de Coisas, ou um material no Roteiro de Materiais.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists foto_url text;
alter table biblioteca_itens add column if not exists foto_url text;
alter table materiais_circulares add column if not exists foto_url text;

-- ============================================================
-- MIGRAÇÃO: migration_notificacoes_novidades.sql
-- ============================================================
-- ============================================================
-- Novas categorias de notificação, desligadas por omissão (para
-- não bombardear quem não pediu): avisar quando alguém publica um
-- novo produto no Mercado, um novo serviço (ou pedido de serviço)
-- no Banco de Serviços, ou um novo item (ou pedido) na Biblioteca
-- de Coisas.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists novos_produtos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_servicos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca boolean not null default false;

-- ============================================================
-- MIGRAÇÃO: migration_pagamento_produtos.sql
-- ============================================================
-- ============================================================
-- Substitui o antigo "meio de troca" (escolha única: dinheiro OU
-- boletos OU oferta) por duas opções independentes que podem
-- coexistir — aceitar dinheiro e/ou aceitar boletos — mais uma
-- opção separada de doação, que quando ativa exclui as outras
-- duas. A conversão é fixa: 1 € = 1 boleto (por isso não há um
-- preço em boletos separado — usa-se sempre o mesmo "preco").
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos add column if not exists aceita_dinheiro boolean not null default true;
alter table produtos add column if not exists aceita_boletos boolean not null default false;
alter table produtos add column if not exists eh_doacao boolean not null default false;

-- Migra os produtos já existentes a partir do campo antigo 'meio_troca'
update produtos set
  aceita_dinheiro = (meio_troca = 'dinheiro'),
  aceita_boletos = (meio_troca = 'boletos'),
  eh_doacao = (meio_troca = 'oferta')
where meio_troca is not null;

-- O comprador escolhe, ao fazer a encomenda, se paga em dinheiro ou em
-- boletos (quando o produto aceita ambos). 'doacao' para produtos grátis.
alter table encomendas add column if not exists metodo_pagamento text check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao'));

-- ============================================================
-- MIGRAÇÃO: migration_pedidos_servicos_biblioteca.sql
-- ============================================================
-- ============================================================
-- Cria as tabelas para "Pedir um serviço" (Banco de Serviços)
-- e "Pedir algo" (Biblioteca de Coisas): um quadro de pedidos
-- onde a comunidade publica o que precisa, e outros podem
-- responder diretamente (a resposta chega como notificação).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists pedidos_servicos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_servicos_ativo on pedidos_servicos(ativo);

alter table pedidos_servicos enable row level security;

drop policy if exists "Pedidos de serviço ativos são públicos" on pedidos_servicos;
create policy "Pedidos de serviço ativos são públicos"
  on pedidos_servicos for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos de serviço" on pedidos_servicos;
create policy "Utilizador autenticado cria pedidos de serviço"
  on pedidos_servicos for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido de serviço" on pedidos_servicos;
create policy "Autor edita o seu pedido de serviço"
  on pedidos_servicos for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido de serviço" on pedidos_servicos;
create policy "Autor apaga o seu pedido de serviço"
  on pedidos_servicos for delete
  using (auth.uid() = user_id);

create table if not exists pedidos_biblioteca (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_biblioteca_ativo on pedidos_biblioteca(ativo);

alter table pedidos_biblioteca enable row level security;

drop policy if exists "Pedidos de biblioteca ativos são públicos" on pedidos_biblioteca;
create policy "Pedidos de biblioteca ativos são públicos"
  on pedidos_biblioteca for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos de biblioteca" on pedidos_biblioteca;
create policy "Utilizador autenticado cria pedidos de biblioteca"
  on pedidos_biblioteca for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido de biblioteca" on pedidos_biblioteca;
create policy "Autor edita o seu pedido de biblioteca"
  on pedidos_biblioteca for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido de biblioteca" on pedidos_biblioteca;
create policy "Autor apaga o seu pedido de biblioteca"
  on pedidos_biblioteca for delete
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_pesquisas_populares.sql
-- ============================================================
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

-- ============================================================
-- MIGRAÇÃO: migration_preferencias_negocio.sql
-- ============================================================
-- ============================================================
-- Cria as tabelas de preferências de negócio, usadas em
-- app/negocio/preferencias — não existiam no schema, apesar de
-- o código já as usar (bug: a funcionalidade falhava em runtime
-- com "relation does not exist").
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_negocio (
  user_id uuid primary key references auth.users(id) on delete cascade,
  frequencia_preferida text,
  tamanho_tipico_kg numeric,
  tamanho_tipico_unidade text default 'kg',
  observacoes text,
  atualizado_em timestamptz default now()
);

alter table preferencias_negocio enable row level security;

drop policy if exists "Negócio vê as suas próprias preferências" on preferencias_negocio;
create policy "Negócio vê as suas próprias preferências"
  on preferencias_negocio for select
  using (auth.uid() = user_id);

drop policy if exists "Negócio cria as suas próprias preferências" on preferencias_negocio;
create policy "Negócio cria as suas próprias preferências"
  on preferencias_negocio for insert
  with check (auth.uid() = user_id);

drop policy if exists "Negócio atualiza as suas próprias preferências" on preferencias_negocio;
create policy "Negócio atualiza as suas próprias preferências"
  on preferencias_negocio for update
  using (auth.uid() = user_id);

create table if not exists preferencias_negocio_categorias (
  user_id uuid references auth.users(id) on delete cascade not null,
  categoria_id uuid references categorias(id) on delete cascade not null,
  primary key (user_id, categoria_id)
);

alter table preferencias_negocio_categorias enable row level security;

drop policy if exists "Negócio vê as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio vê as suas categorias preferidas"
  on preferencias_negocio_categorias for select
  using (auth.uid() = user_id);

drop policy if exists "Negócio gere as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio gere as suas categorias preferidas"
  on preferencias_negocio_categorias for insert
  with check (auth.uid() = user_id);

drop policy if exists "Negócio remove as suas categorias preferidas" on preferencias_negocio_categorias;
create policy "Negócio remove as suas categorias preferidas"
  on preferencias_negocio_categorias for delete
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_preferencias_notificacoes.sql
-- ============================================================
-- ============================================================
-- Cria a tabela de preferências de notificações: permite a cada
-- utilizador escolher que tipos de notificação quer receber
-- (pedidos, encomendas/trocas, fórum, comentários) e se quer
-- também recebê-las por email.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_notificacoes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pedidos boolean not null default true,
  encomendas_trocas boolean not null default true,
  forum boolean not null default true,
  comentarios boolean not null default true,
  email_ativado boolean not null default false,
  atualizado_em timestamptz default now()
);

alter table preferencias_notificacoes enable row level security;

drop policy if exists "Utilizador vê as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador vê as suas próprias preferências de notificação"
  on preferencias_notificacoes for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador cria as suas próprias preferências de notificação"
  on preferencias_notificacoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza as suas próprias preferências de notificação" on preferencias_notificacoes;
create policy "Utilizador atualiza as suas próprias preferências de notificação"
  on preferencias_notificacoes for update
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_preferencias_seccoes.sql
-- ============================================================
-- ============================================================
-- Permite a cada utilizador desativar, só para si, secções da app
-- que não usa (ficam escondidas do menu principal, mas continuam
-- a existir para os outros utilizadores).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists preferencias_secoes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mercado boolean not null default true,
  banco_servicos boolean not null default true,
  biblioteca boolean not null default true,
  cadeia_circular boolean not null default true,
  forum boolean not null default true,
  mensagens boolean not null default true,
  notificacoes boolean not null default true,
  atualizado_em timestamptz default now()
);

-- Caso a tabela já exista de uma versão anterior, garante que estas 3
-- colunas novas (usadas para escolher os ícones do cabeçalho no
-- telemóvel) ficam lá na mesma.
alter table preferencias_secoes add column if not exists forum boolean not null default true;
alter table preferencias_secoes add column if not exists mensagens boolean not null default true;
alter table preferencias_secoes add column if not exists notificacoes boolean not null default true;

alter table preferencias_secoes enable row level security;

drop policy if exists "Utilizador vê as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador vê as suas próprias preferências de secções"
  on preferencias_secoes for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador cria as suas próprias preferências de secções"
  on preferencias_secoes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador atualiza as suas próprias preferências de secções" on preferencias_secoes;
create policy "Utilizador atualiza as suas próprias preferências de secções"
  on preferencias_secoes for update
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_regiao_perfis.sql
-- ============================================================
-- ============================================================
-- Adiciona o campo "regiao" à tabela perfis, para que
-- consumidores/negócios também possam desenhar a sua área de
-- interesse no mapa (ex: para receberem sugestões de produtores
-- dessa zona).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists regiao jsonb;

-- ============================================================
-- MIGRAÇÃO: migration_regiao_produtor.sql
-- ============================================================
-- ============================================================
-- Adiciona o campo "regiao" à tabela produtores: guarda o
-- polígono (lista de pontos {lat,lng}) desenhado no mapa,
-- usado pelo filtro de região dos consumidores em /produtos.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtores add column if not exists regiao jsonb;

-- ============================================================
-- MIGRAÇÃO: migration_rls_forum_categorias.sql
-- ============================================================
-- ============================================================
-- Ativa a RLS (Row Level Security) em falta na tabela
-- forum_categorias — esta tabela nunca teve RLS ativado, o que
-- a deixava totalmente aberta a inserções/alterações por
-- qualquer pessoa (mesmo sem sessão), diretamente pela API do
-- Supabase, e não só através da app.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table forum_categorias enable row level security;

drop policy if exists "Categorias do fórum são públicas para leitura" on forum_categorias;
create policy "Categorias do fórum são públicas para leitura"
  on forum_categorias for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias" on forum_categorias;
create policy "Qualquer utilizador autenticado pode criar categorias"
  on forum_categorias for insert
  with check (auth.uid() is not null);

-- ============================================================
-- MIGRAÇÃO: migration_saldo_antes_transacao.sql
-- ============================================================
-- ============================================================
-- Adiciona à tabela de transações o saldo que o utilizador tinha
-- imediatamente antes de cada transação, para dar contexto ao
-- histórico (em vez de mostrar só o valor movimentado).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_transacoes add column if not exists saldo_antes numeric(10,4);

-- ============================================================
-- MIGRAÇÃO: migration_separar_categorias_notificacao.sql
-- ============================================================
-- ============================================================
-- As categorias de notificação "pedidos" e "encomendas_trocas"
-- misturavam eventos de várias secções (Mercado, Banco de
-- Serviços, Biblioteca de Coisas), o que impedia desativar as
-- notificações de uma secção sem afetar as outras.
--
-- Esta migração separa-as em categorias específicas por secção:
--   - encomendas_mercado   → Mercado (novas encomendas, estados)
--   - pedidos_servicos     → Banco de Serviços (pedidos de troca, estados)
--   - pedidos_biblioteca   → Biblioteca de Coisas (pedidos de empréstimo, estados)
--
-- As colunas antigas 'pedidos' e 'encomendas_trocas' deixam de ser
-- usadas pelo código mas ficam na tabela (não é preciso removê-las).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists encomendas_mercado boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca boolean not null default true;

-- Migra o valor das colunas antigas para as novas, para quem já tinha
-- desativado algo antes desta separação existir.
alter table preferencias_notificacoes add column if not exists pedidos_circular boolean not null default true;

update preferencias_notificacoes set
  encomendas_mercado = encomendas_trocas,
  pedidos_servicos = pedidos,
  pedidos_biblioteca = pedidos
where true;

-- ============================================================
-- MIGRAÇÃO: migration_forum_anexos.sql
-- ============================================================
-- ============================================================
-- Permite anexar uma imagem/ficheiro pequeno e ter hiperligações
-- clicáveis nos tópicos e respostas do fórum.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table forum_topicos add column if not exists anexo_url text;
alter table forum_topicos add column if not exists anexo_nome text;
alter table forum_topicos add column if not exists anexo_tipo text;

alter table forum_respostas add column if not exists anexo_url text;
alter table forum_respostas add column if not exists anexo_nome text;
alter table forum_respostas add column if not exists anexo_tipo text;

-- Bucket de storage para os anexos do fórum (público para leitura,
-- só utilizadores autenticados podem fazer upload).
insert into storage.buckets (id, name, public)
values ('forum-anexos', 'forum-anexos', true)
on conflict (id) do nothing;

drop policy if exists "Anexos do fórum são públicos para leitura" on storage;
create policy "Anexos do fórum são públicos para leitura"
  on storage.objects for select
  using (bucket_id = 'forum-anexos');

drop policy if exists "Utilizador autenticado envia anexos do fórum" on storage;
create policy "Utilizador autenticado envia anexos do fórum"
  on storage.objects for insert
  with check (bucket_id = 'forum-anexos' and auth.uid() is not null);

-- ============================================================
-- MIGRAÇÃO: migration_fotos_publicacoes.sql
-- ============================================================
-- ============================================================
-- Permite acrescentar uma foto ao publicar um serviço, um item da
-- Biblioteca de Coisas, ou um material do Roteiro de Materiais.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists foto_url text;
alter table biblioteca_itens add column if not exists foto_url text;
alter table materiais_circulares add column if not exists foto_url text;

-- Bucket de storage partilhado para estas fotos (público para leitura,
-- só utilizadores autenticados podem fazer upload).
insert into storage.buckets (id, name, public)
values ('publicacoes-fotos', 'publicacoes-fotos', true)
on conflict (id) do nothing;

drop policy if exists "Fotos de publicações são públicas para leitura" on storage.objects;
create policy "Fotos de publicações são públicas para leitura"
  on storage.objects for select
  using (bucket_id = 'publicacoes-fotos');

drop policy if exists "Utilizador autenticado envia fotos de publicações" on storage.objects;
create policy "Utilizador autenticado envia fotos de publicações"
  on storage.objects for insert
  with check (bucket_id = 'publicacoes-fotos' and auth.uid() is not null);

-- ============================================================
-- MIGRAÇÃO: migration_push_notifications.sql
-- ============================================================
-- ============================================================
-- Guarda as subscrições de notificações push (Web Push API) de
-- cada utilizador, uma por dispositivo/browser onde ativou as
-- notificações. Necessário para poder enviar notificações push
-- reais para o telemóvel (incluindo dentro da app instalada via
-- TWA/Bubblewrap, que usa o motor do Chrome).
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  endpoint text not null unique,
  chave_p256dh text not null,
  chave_auth text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_push_subscriptions_user on push_subscriptions(user_id);

alter table push_subscriptions enable row level security;

drop policy if exists "Utilizador vê as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador vê as suas próprias subscrições push"
  on push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador cria as suas próprias subscrições push"
  on push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador remove as suas próprias subscrições push" on push_subscriptions;
create policy "Utilizador remove as suas próprias subscrições push"
  on push_subscriptions for delete
  using (auth.uid() = user_id);

-- Ativar/desativar notificações push, por dispositivo.
alter table preferencias_notificacoes add column if not exists push_ativado boolean not null default false;

-- ============================================================
-- MIGRAÇÃO: migration_trigger_criar_perfil.sql
-- ============================================================
-- ============================================================
-- Corrige o erro "new row violates row-level security policy
-- for table perfis" que passou a acontecer depois de ativarmos
-- a confirmação de email.
--
-- Antes, a conta ficava com sessão ativa logo após o signUp, e o
-- código conseguia inserir a linha em "perfis" (e "produtores")
-- porque auth.uid() já correspondia ao novo utilizador. Com a
-- confirmação de email ativada, NÃO há sessão até a pessoa
-- clicar no link do email — e sem sessão, auth.uid() é nulo,
-- pelo que a RLS bloqueia sempre esse insert.
--
-- A solução standard do Supabase para isto é um trigger na tabela
-- auth.users, que corre com privilégios de "security definer"
-- (ou seja, ignora a RLS) e cria o perfil (e o produtor, se for
-- o caso) a partir dos dados enviados em signUp({ options: { data: {...} } }).
-- ============================================================

-- A tabela produtores não tinha uma restrição UNIQUE em user_id
-- (só uma foreign key) — sem isso, "on conflict (user_id)" no
-- trigger abaixo falhava. Adiciona-se aqui, de forma seguro para
-- correr mais do que uma vez.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'produtores_user_id_key'
  ) then
    alter table produtores add constraint produtores_user_id_key unique (user_id);
  end if;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao'
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_colunas_notificacoes.sql
-- ============================================================
-- ============================================================
-- Correção direta: garante que TODAS as colunas que a app espera
-- em preferencias_notificacoes existem, sem tocar em políticas
-- (que já devem estar criadas). Seguro de correr quantas vezes
-- quiseres.
-- ============================================================

alter table preferencias_notificacoes add column if not exists pedidos boolean not null default true;
alter table preferencias_notificacoes add column if not exists encomendas_trocas boolean not null default true;
alter table preferencias_notificacoes add column if not exists forum boolean not null default true;
alter table preferencias_notificacoes add column if not exists comentarios boolean not null default true;
alter table preferencias_notificacoes add column if not exists email_ativado boolean not null default false;
alter table preferencias_notificacoes add column if not exists mensagens boolean not null default true;

alter table preferencias_notificacoes add column if not exists encomendas_mercado boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_circular boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_produtos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_servicos boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca boolean not null default false;
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares boolean not null default false;

alter table preferencias_notificacoes add column if not exists push_ativado boolean not null default false;

-- Copia os valores das colunas antigas para as novas, só para quem
-- já tinha desativado algo antes desta separação existir (não faz
-- mal correr mesmo que não haja dados para migrar).
update preferencias_notificacoes set
  encomendas_mercado = encomendas_trocas,
  pedidos_servicos = pedidos,
  pedidos_biblioteca = pedidos
where true;

-- ============================================================
-- MIGRAÇÃO: migration_canais_por_categoria.sql
-- ============================================================
-- ============================================================
-- Permite escolher, por categoria, se cada tipo de notificação
-- deve chegar por email e/ou por push — em vez de um único
-- interruptor geral que se aplica a tudo.
--
-- Os interruptores gerais (email_ativado, push_ativado) continuam a
-- existir e funcionam como "disjuntor principal": se estiverem
-- desligados, não se envia nada por esse canal, seja qual for a
-- categoria. As colunas novas abaixo servem para desligar canais
-- específicos só para certas categorias, mantendo tudo o resto ligado
-- (por isso o valor por omissão é "true" — não muda o comportamento
-- de quem já usa a app).
-- ============================================================

alter table preferencias_notificacoes add column if not exists encomendas_mercado_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists encomendas_mercado_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_servicos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_servicos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_biblioteca_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_biblioteca_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists pedidos_circular_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists pedidos_circular_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists forum_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists forum_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists comentarios_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists comentarios_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists mensagens_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists mensagens_push boolean not null default true;

-- O mesmo para as categorias de "novidades" (novos produtos, etc.)
alter table preferencias_notificacoes add column if not exists novos_produtos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_produtos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_servicos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_servicos_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_itens_biblioteca_push boolean not null default true;

alter table preferencias_notificacoes add column if not exists novos_materiais_circulares_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists novos_materiais_circulares_push boolean not null default true;

-- ============================================================
-- MIGRAÇÃO: migration_convites.sql
-- ============================================================
-- ============================================================
-- Sistema de convites: durante esta fase de testes, só é possível
-- criar conta com um código de convite válido (por usar). Qualquer
-- utilizador registado pode gerar códigos e partilhá-los.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists convites (
  id uuid primary key default uuid_generate_v4(),
  codigo text not null unique,
  criado_por uuid references auth.users(id) on delete cascade not null,
  usado_por uuid references auth.users(id) on delete set null,
  usado_em timestamptz,
  criado_em timestamptz default now()
);

create index if not exists idx_convites_criado_por on convites(criado_por);
create index if not exists idx_convites_codigo on convites(codigo);

alter table convites enable row level security;

-- Qualquer pessoa (mesmo sem sessão) precisa de conseguir verificar se um
-- código existe e ainda não foi usado, no momento do registo — por isso
-- o select é público. Não expomos aqui nada sensível (só código/estado).
drop policy if exists "Qualquer pessoa pode verificar um código de convite" on convites;
create policy "Qualquer pessoa pode verificar um código de convite"
  on convites for select
  using (true);

drop policy if exists "Utilizador autenticado cria convites em seu nome" on convites;
create policy "Utilizador autenticado cria convites em seu nome"
  on convites for insert
  with check (auth.uid() = criado_por);

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_defaults_novidades.sql
-- ============================================================
-- ============================================================
-- As categorias de "Novidades da comunidade" já vinham desativadas
-- por omissão, mas os canais (email/push) delas vinham com "true"
-- por omissão — o que não faz sentido, e pode confundir visualmente
-- (checkboxes de email/push marcadas por baixo de uma categoria
-- desmarcada). Corrige o valor por omissão da coluna para "false".
-- Não afeta quem já tenha uma preferência guardada explicitamente.
-- ============================================================

alter table preferencias_notificacoes alter column novos_produtos_email set default false;
alter table preferencias_notificacoes alter column novos_produtos_push set default false;
alter table preferencias_notificacoes alter column novos_servicos_email set default false;
alter table preferencias_notificacoes alter column novos_servicos_push set default false;
alter table preferencias_notificacoes alter column novos_itens_biblioteca_email set default false;
alter table preferencias_notificacoes alter column novos_itens_biblioteca_push set default false;
alter table preferencias_notificacoes alter column novos_materiais_circulares_email set default false;
alter table preferencias_notificacoes alter column novos_materiais_circulares_push set default false;

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa.sql
-- ============================================================
-- ============================================================
-- Permite que qualquer conta (consumidor, negócio, ou produtor) se
-- identifique como parte de uma cooperativa, com um mecanismo de
-- confirmação por apadrinhamento:
--
-- - A primeira pessoa a indicar o nome de uma cooperativa fica
--   confirmada automaticamente (é a "fundadora" dessa cooperativa
--   na plataforma).
-- - Quem indicar o nome de uma cooperativa que já tem alguém
--   confirmado fica "pendente", até que alguém já confirmado dessa
--   mesma cooperativa a confirme manualmente (em /perfil/cooperativa).
-- ============================================================

alter table perfis add column if not exists cooperativa_nome text;
alter table perfis add column if not exists cooperativa_confirmada boolean not null default false;
alter table perfis add column if not exists cooperativa_confirmada_por uuid references auth.users(id) on delete set null;

create index if not exists idx_perfis_cooperativa on perfis(lower(cooperativa_nome));

-- Atualiza o trigger de criação de conta para também tratar da
-- cooperativa (ver migration_trigger_criar_perfil.sql para o resto
-- da lógica, que se mantém igual).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
  v_ja_ha_confirmado boolean := false;
begin
  if v_cooperativa is not null then
    select exists(
      select 1 from public.perfis
      where lower(cooperativa_nome) = lower(v_cooperativa) and cooperativa_confirmada = true
    ) into v_ja_ha_confirmado;
  end if;

  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    case when v_cooperativa is not null and not v_ja_ha_confirmado then true else false end
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ============================================================
-- MIGRAÇÃO: migration_admin_cooperativa.sql
-- ============================================================
-- ============================================================
-- Substitui o mecanismo de confirmação de cooperativa (que era por
-- apadrinhamento entre membros) por confirmação centralizada de um
-- administrador. Também introduz o conceito de "administrador":
-- uma conta normal, com uma flag extra, que consegue rever e
-- confirmar pedidos de cooperativa em /admin/cooperativas.
-- ============================================================

alter table perfis add column if not exists eh_admin boolean not null default false;

-- Já não é preciso guardar quem confirmou (era usado para saber se
-- alguém era "fundador"); mantemos a coluna para não partir nada que
-- já exista, mas deixa de ser usada por código novo.

-- Simplifica o trigger de criação de conta: a cooperativa nunca mais
-- fica confirmada automaticamente (nem para quem é o primeiro a
-- indicá-la) — fica sempre pendente, à espera de um administrador.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    false
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ============================================================
-- IMPORTANTE — passo manual:
-- Depois de correres esta migração, torna-te administrador correndo
-- (substitui pelo teu email):
--
-- update perfis set eh_admin = true
-- where user_id = (select id from auth.users where email = 'o-teu-email@exemplo.com');
-- ============================================================

-- ============================================================
-- MIGRAÇÃO: migration_visibilidade_cooperativa.sql
-- ============================================================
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
  -- Versão para várias cooperativas (ver migration_cooperativas_multiplas.sql).
  select exists (
    select 1
    from public.cooperativa_membros a
    join public.cooperativa_membros b on a.cooperativa_id = b.cooperativa_id
    where a.user_id = auth.uid()
      and b.user_id = dono_id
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

-- ============================================================
-- MIGRAÇÃO: migration_mensalidades.sql
-- ============================================================
-- ============================================================
-- Mensalidade para produtores e negócios, com 2 meses de teste
-- grátis. Cooperativas pagam em conjunto, com desconto: 10€ por
-- cada bloco de 5 produtores confirmados na cooperativa (em vez de
-- 5€ por produtor a título individual).
--
-- Cobrança feita via Stripe Subscriptions (ver lib/stripe.ts,
-- lib/mensalidade.ts e app/api/stripe/webhook). Esta migração só
-- trata do lado da base de dados.
-- Executar no editor SQL do Supabase.
-- ============================================================

-- ---------------------------------------------
-- Cooperativas — normaliza o que até agora era só um texto livre
-- (perfis.cooperativa_nome), para poder ter uma subscrição Stripe
-- própria por cooperativa.
-- ---------------------------------------------
create table if not exists cooperativas (
  id uuid primary key default uuid_generate_v4(),
  nome text not null unique,
  estado text not null default 'teste' check (estado in ('teste', 'ativa', 'atrasada', 'cancelada')),
  data_fim_teste timestamptz not null default (now() + interval '60 days'),
  email_faturacao text, -- contacto responsável por pagar a mensalidade da cooperativa (definido por um admin)
  stripe_customer_id text,
  stripe_subscription_id text,
  criado_em timestamptz default now()
);

alter table perfis add column if not exists cooperativa_id uuid references cooperativas(id) on delete set null;

-- Cria uma cooperativa para cada nome já confirmado por alguém e
-- liga os respetivos perfis (o desconto só interessa a quem está
-- confirmado; pedidos pendentes continuam a usar só cooperativa_nome).
insert into cooperativas (nome)
select distinct cooperativa_nome
from perfis
where cooperativa_confirmada = true and cooperativa_nome is not null
on conflict (nome) do nothing;

update perfis p
set cooperativa_id = c.id
from cooperativas c
where p.cooperativa_confirmada = true
  and p.cooperativa_nome is not null
  and lower(p.cooperativa_nome) = lower(c.nome);

alter table cooperativas enable row level security;

create policy "Cooperativas são públicas"
  on cooperativas for select using (true);

-- ---------------------------------------------
-- Mensalidade individual (produtores e negócios que não estão numa
-- cooperativa confirmada). Consumidores não têm linha nesta tabela.
-- ---------------------------------------------
create table if not exists mensalidades (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('produtor', 'negocio')),
  estado text not null default 'teste' check (estado in ('teste', 'ativa', 'atrasada', 'cancelada')),
  data_fim_teste timestamptz not null default (now() + interval '60 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);

alter table mensalidades enable row level security;

create policy "Utilizador vê a sua própria mensalidade"
  on mensalidades for select using (auth.uid() = user_id);

-- ---------------------------------------------
-- Cria automaticamente a linha de mensalidade para quem se regista
-- como produtor ou negócio (o teste de 60 dias começa na conta).
-- ---------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    false
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    -- aprovado = true: por agora a mensalidade ainda não existe (fase de
    -- teste), por isso todos os produtores ficam aprovados/visíveis desde
    -- logo. Quando a cobrança da mensalidade estiver ativa, a aprovação
    -- passa a ficar condicionada à confirmação do pagamento.
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  if v_tipo in ('produtor', 'negocio') then
    insert into public.mensalidades (user_id, tipo)
    values (new.id, v_tipo)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------
-- Verifica se a conta está em dia com a mensalidade (ou isenta,
-- por ser consumidor). Usada nas policies abaixo para bloquear
-- publicar produtos / receber encomendas quando atrasada.
-- Produtores numa cooperativa confirmada dependem do estado da
-- cooperativa, não do estado individual.
-- ---------------------------------------------
create or replace function public.mensalidade_ok(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_tipo text;
  v_cooperativa_id uuid;
  v_cooperativa_confirmada boolean;
  v_coop_estado text;
  v_coop_fim_teste timestamptz;
  v_estado text;
  v_fim_teste timestamptz;
begin
  select tipo, cooperativa_id, cooperativa_confirmada
    into v_tipo, v_cooperativa_id, v_cooperativa_confirmada
  from perfis where user_id = p_user_id;

  if v_tipo is null or v_tipo = 'consumidor' then
    return true;
  end if;

  if v_cooperativa_confirmada and v_cooperativa_id is not null and v_tipo = 'produtor' then
    select estado, data_fim_teste into v_coop_estado, v_coop_fim_teste
    from cooperativas where id = v_cooperativa_id;

    return v_coop_estado = 'ativa' or (v_coop_estado = 'teste' and v_coop_fim_teste > now());
  end if;

  select estado, data_fim_teste into v_estado, v_fim_teste
  from mensalidades where user_id = p_user_id;

  if v_estado is null then
    return true; -- sem linha de mensalidade (não devia acontecer para produtor/negocio, mas não bloqueia por omissão)
  end if;

  return v_estado = 'ativa' or (v_estado = 'teste' and v_fim_teste > now());
end;
$$;

-- ---------------------------------------------
-- Aplica o bloqueio: produtor atrasado não consegue criar/editar
-- produtos nem receber novas encomendas.
-- ---------------------------------------------
drop policy if exists "Produtor gere os seus produtos" on produtos;
create policy "Produtor gere os seus produtos"
  on produtos for all
  using (
    produtor_id in (select id from produtores where user_id = auth.uid())
  )
  with check (
    produtor_id in (select id from produtores where user_id = auth.uid())
    and public.mensalidade_ok(auth.uid())
  );

-- Um negócio (ou produtor) com a mensalidade atrasada não consegue
-- fazer novas encomendas; consumidores não são afetados (mensalidade_ok
-- devolve true para quem não é produtor/negocio).
drop policy if exists "Utilizador autenticado faz encomendas" on encomendas;
create policy "Utilizador autenticado faz encomendas"
  on encomendas for insert
  with check (auth.uid() = comprador_id and public.mensalidade_ok(auth.uid()));

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_perfil_mensagens.sql
-- ============================================================
-- ============================================================
-- Mensagens de grupo entre membros confirmados da mesma
-- cooperativa (separado das mensagens diretas 1-para-1 que já
-- existiam). Usa a tabela `cooperativas` criada em
-- migration_mensalidades.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists mensagens_cooperativa (
  id uuid primary key default uuid_generate_v4(),
  cooperativa_id uuid references cooperativas(id) on delete cascade not null,
  autor_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_cooperativa_cooperativa on mensagens_cooperativa(cooperativa_id);

alter table mensagens_cooperativa enable row level security;

-- Reaproveitada por ambas as policies abaixo: só quem está confirmado
-- nessa cooperativa (perfis.cooperativa_confirmada = true) pode ler ou
-- escrever no grupo dela.
create or replace function public.membro_confirmado_da_cooperativa(p_cooperativa_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  -- Versão para várias cooperativas (ver migration_cooperativas_multiplas.sql).
  -- Se ainda não existir a tabela, corre primeiro essa migração.
  select exists(
    select 1 from cooperativa_membros
    where user_id = auth.uid()
      and cooperativa_id = p_cooperativa_id
  );
$$;

drop policy if exists "Membros confirmados veem as mensagens da cooperativa" on mensagens_cooperativa;
create policy "Membros confirmados veem as mensagens da cooperativa"
  on mensagens_cooperativa for select
  using (public.membro_confirmado_da_cooperativa(cooperativa_id));

drop policy if exists "Membros confirmados escrevem na cooperativa" on mensagens_cooperativa;
create policy "Membros confirmados escrevem na cooperativa"
  on mensagens_cooperativa for insert
  with check (auth.uid() = autor_id and public.membro_confirmado_da_cooperativa(cooperativa_id));

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_perfil_editavel.sql
-- ============================================================
-- ============================================================
-- Campos de contacto/apresentação do perfil público de cada
-- cooperativa (descrição, localização, contactos), editáveis por
-- qualquer membro confirmado dessa cooperativa.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists descricao text;
alter table cooperativas add column if not exists localidade text;
alter table cooperativas add column if not exists email_publico text;
alter table cooperativas add column if not exists site text;
alter table cooperativas add column if not exists telefone text;

-- Não damos uma policy de "update" genérica na tabela — isso deixaria
-- qualquer membro alterar também os campos de faturação (stripe_*,
-- estado, email_faturacao) via API direta. Em vez disso, esta função
-- só mexe nos campos de apresentação pública, e verifica a membership
-- internamente (security definer).
create or replace function public.atualizar_perfil_cooperativa(
  p_cooperativa_id uuid,
  p_descricao text,
  p_localidade text,
  p_email_publico text,
  p_site text,
  p_telefone text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    raise exception 'Só membros confirmados desta cooperativa podem editar o perfil.';
  end if;

  update cooperativas set
    descricao = nullif(trim(p_descricao), ''),
    localidade = nullif(trim(p_localidade), ''),
    email_publico = nullif(trim(p_email_publico), ''),
    site = nullif(trim(p_site), ''),
    telefone = nullif(trim(p_telefone), '')
  where id = p_cooperativa_id;
end;
$$;

grant execute on function public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text) to authenticated;

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_produtores_cobertos.sql
-- ============================================================
-- ============================================================
-- Cooperativas com mensalidade ativa só cobrem os produtores que
-- forem explicitamente marcados como "cobertos" pelo plano — os
-- restantes continuam a pagar a mensalidade individual. Isto reflete
-- que a cooperativa paga por blocos de 5 (10€ cada), podendo cobrir
-- menos produtores do que os que tem confirmados.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists cooperativa_coberto boolean not null default false;

-- Migração de transição: cooperativas que já tinham mensalidade ativa
-- antes desta funcionalidade existir continuam a cobrir todos os
-- produtores que já tinham confirmados, para não lhes cancelar a
-- cobertura nem a subscrição Stripe de um dia para o outro. Só depois
-- disto é que a gestão fica manual (ver /perfil/cooperativa/produtores).
update perfis p
set cooperativa_coberto = true
from cooperativas c
where p.cooperativa_id = c.id
  and p.cooperativa_confirmada = true
  and p.tipo = 'produtor'
  and c.stripe_subscription_id is not null;

-- Atualiza a função de verificação: um produtor só fica isento da
-- mensalidade individual se, além de confirmado na cooperativa, for
-- explicitamente coberto pelo plano dela.
create or replace function public.mensalidade_ok(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_tipo text;
  v_cooperativa_id uuid;
  v_cooperativa_confirmada boolean;
  v_cooperativa_coberto boolean;
  v_coop_estado text;
  v_coop_fim_teste timestamptz;
  v_estado text;
  v_fim_teste timestamptz;
begin
  select tipo, cooperativa_id, cooperativa_confirmada, cooperativa_coberto
    into v_tipo, v_cooperativa_id, v_cooperativa_confirmada, v_cooperativa_coberto
  from perfis where user_id = p_user_id;

  if v_tipo is null or v_tipo = 'consumidor' then
    return true;
  end if;

  if v_cooperativa_confirmada and v_cooperativa_coberto and v_cooperativa_id is not null and v_tipo = 'produtor' then
    select estado, data_fim_teste into v_coop_estado, v_coop_fim_teste
    from cooperativas where id = v_cooperativa_id;

    return v_coop_estado = 'ativa' or (v_coop_estado = 'teste' and v_coop_fim_teste > now());
  end if;

  select estado, data_fim_teste into v_estado, v_fim_teste
  from mensalidades where user_id = p_user_id;

  if v_estado is null then
    return true;
  end if;

  return v_estado = 'ativa' or (v_estado = 'teste' and v_fim_teste > now());
end;
$$;

-- ============================================================
-- MIGRAÇÃO: migration_multiplas_fotos.sql
-- ============================================================
-- ============================================================
-- Permite várias fotos por publicação (serviço, item da Biblioteca
-- de Coisas, material do Roteiro) em vez de uma só. `foto_url`
-- mantém-se sincronizado com a primeira foto de `fotos_urls`, para
-- não partir código existente que ainda lê só `foto_url`.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists fotos_urls text[] not null default '{}';
alter table biblioteca_itens add column if not exists fotos_urls text[] not null default '{}';
alter table materiais_circulares add column if not exists fotos_urls text[] not null default '{}';

update boletos_servicos set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';
update biblioteca_itens set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';
update materiais_circulares set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';

-- ============================================================
-- MIGRAÇÃO: migration_comunidades.sql
-- ============================================================
-- ============================================================
-- Comunidades: grupos criados por qualquer utilizador (diferente
-- da "cooperativa", que representa uma cooperativa real e passa
-- por confirmação de um administrador). Quem cria uma comunidade
-- pode convidar outras pessoas através de um código, e ao publicar
-- um serviço, um item da biblioteca ou um material do roteiro,
-- pode escolher partilhar com o mundo, com uma ou mais das suas
-- comunidades, ou com ambos.
-- ============================================================

create table if not exists comunidades (
  id uuid primary key default uuid_generate_v4(),
  nome text not null,
  descricao text,
  criado_por uuid references auth.users(id) on delete cascade not null,
  codigo_convite text not null unique,
  criado_em timestamptz default now()
);

create table if not exists comunidade_membros (
  comunidade_id uuid references comunidades(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  codigo_usado text,
  entrou_em timestamptz default now(),
  primary key (comunidade_id, user_id)
);

create index if not exists idx_comunidade_membros_user on comunidade_membros(user_id);

alter table comunidades enable row level security;
alter table comunidade_membros enable row level security;

-- Função auxiliar: verdadeiro se auth.uid() for membro da comunidade
-- dada. security definer para evitar o problema de "ovo e galinha"
-- com as políticas RLS de comunidade_membros/comunidades.
create or replace function public.membro_de_comunidade(p_comunidade_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.comunidade_id = p_comunidade_id and m.user_id = auth.uid()
  );
$$;

-- Função auxiliar: verdadeiro se auth.uid() for membro de alguma das
-- comunidades dadas (usada para decidir a visibilidade de publicações).
create or replace function public.utilizador_em_alguma_comunidade(p_comunidades uuid[])
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.user_id = auth.uid() and m.comunidade_id = any(p_comunidades)
  );
$$;

-- Função auxiliar: verdadeiro se o código dado corresponder à
-- comunidade (ou se quem pede for já a/o fundador/a, para o
-- auto-ingresso no momento da criação).
create or replace function public.codigo_convite_valido(p_comunidade_id uuid, p_codigo text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id
      and (c.criado_por = auth.uid() or c.codigo_convite = upper(trim(coalesce(p_codigo, ''))))
  );
$$;

-- Procura uma comunidade pelo código de convite, sem expor a
-- listagem de comunidades nem os códigos de outras comunidades.
create or replace function public.obter_comunidade_por_codigo(p_codigo text)
returns table(id uuid, nome text, descricao text)
language sql
security definer
stable
as $$
  select id, nome, descricao from public.comunidades
  where codigo_convite = upper(trim(coalesce(p_codigo, '')));
$$;

drop policy if exists "Membros veem as suas comunidades" on comunidades;
create policy "Membros veem as suas comunidades"
  on comunidades for select
  using (criado_por = auth.uid() or public.membro_de_comunidade(id));

drop policy if exists "Utilizador autenticado cria uma comunidade" on comunidades;
create policy "Utilizador autenticado cria uma comunidade"
  on comunidades for insert
  with check (auth.uid() = criado_por);

drop policy if exists "Fundador atualiza a comunidade" on comunidades;
create policy "Fundador atualiza a comunidade"
  on comunidades for update
  using (criado_por = auth.uid())
  with check (criado_por = auth.uid());

drop policy if exists "Fundador apaga a comunidade" on comunidades;
create policy "Fundador apaga a comunidade"
  on comunidades for delete
  using (criado_por = auth.uid());

drop policy if exists "Membros veem os membros da mesma comunidade" on comunidade_membros;
create policy "Membros veem os membros da mesma comunidade"
  on comunidade_membros for select
  using (user_id = auth.uid() or public.membro_de_comunidade(comunidade_id));

drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
  );

drop policy if exists "Utilizador sai de uma comunidade" on comunidade_membros;
create policy "Utilizador sai de uma comunidade"
  on comunidade_membros for delete
  using (user_id = auth.uid());

-- ============================================================
-- Partilha de publicações com uma ou mais comunidades e/ou o mundo
-- ============================================================

alter table boletos_servicos add column if not exists partilha_mundo boolean not null default true;
alter table boletos_servicos add column if not exists partilha_comunidades uuid[] not null default '{}';

alter table biblioteca_itens add column if not exists partilha_mundo boolean not null default true;
alter table biblioteca_itens add column if not exists partilha_comunidades uuid[] not null default '{}';

alter table materiais_circulares add column if not exists partilha_mundo boolean not null default true;
alter table materiais_circulares add column if not exists partilha_comunidades uuid[] not null default '{}';

drop policy if exists "Serviços ativos são públicos" on boletos_servicos;
create policy "Serviços ativos são públicos"
  on boletos_servicos for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );

drop policy if exists "Itens são públicos" on biblioteca_itens;
create policy "Itens são públicos"
  on biblioteca_itens for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );

drop policy if exists "Materiais da cadeia circular são públicos para leitura" on materiais_circulares;
create policy "Materiais da cadeia circular são públicos para leitura"
  on materiais_circulares for select
  using (
    user_id = auth.uid()
    or (
      (visivel_apenas_cooperativa = false or public.mesma_cooperativa_confirmada(user_id))
      and (partilha_mundo = true or public.utilizador_em_alguma_comunidade(partilha_comunidades))
    )
  );

-- ============================================================
-- MIGRAÇÃO: migration_disponibilidade_flexivel.sql
-- ============================================================
-- ============================================================
-- Permite marcar um serviço do Banco de Serviços como tendo
-- disponibilidade "flexível" (a combinar diretamente com quem
-- pede), em vez de ter de indicar um número fixo de horas/minutos
-- por semana e um horário semanal.
-- ============================================================

alter table boletos_servicos add column if not exists disponibilidade_flexivel boolean not null default false;

-- ============================================================
-- MIGRAÇÃO: migration_comunidades_perfil_mensagens.sql
-- ============================================================
-- ============================================================
-- Perfil de comunidade (foto) e mensagens de grupo entre membros
-- da mesma comunidade — equivalente ao que já existe para
-- cooperativas, mas para as comunidades criadas por utilizadores
-- (ver migration_comunidades.sql).
-- ============================================================

alter table comunidades add column if not exists foto_url text;

create table if not exists mensagens_comunidade (
  id uuid primary key default uuid_generate_v4(),
  comunidade_id uuid references comunidades(id) on delete cascade not null,
  autor_id uuid references auth.users(id) on delete cascade not null,
  conteudo text not null,
  criado_em timestamptz default now()
);

create index if not exists idx_mensagens_comunidade_comunidade on mensagens_comunidade(comunidade_id);

alter table mensagens_comunidade enable row level security;

-- Reaproveita a função public.membro_de_comunidade(uuid), já criada em
-- migration_comunidades.sql, para verificar a membership.
drop policy if exists "Membros veem as mensagens da comunidade" on mensagens_comunidade;
create policy "Membros veem as mensagens da comunidade"
  on mensagens_comunidade for select
  using (public.membro_de_comunidade(comunidade_id));

drop policy if exists "Membros escrevem na comunidade" on mensagens_comunidade;
create policy "Membros escrevem na comunidade"
  on mensagens_comunidade for insert
  with check (auth.uid() = autor_id and public.membro_de_comunidade(comunidade_id));

-- ============================================================
-- MIGRAÇÃO: migration_jeira.sql
-- ============================================================
-- ============================================================
-- Jeira: projetos de voluntariado puro (sem boletos). Qualquer
-- utilizador pode criar um projeto; só quem o cria gere as suas
-- tarefas e candidatos. Um projeto sem comunidade é visível a
-- todos; associado a uma comunidade, só é visível a membros
-- confirmados dessa comunidade (mesma lógica de
-- public.membro_de_comunidade já usada para as publicações).
-- ============================================================

create table if not exists jeira_projetos (
  id uuid primary key default uuid_generate_v4(),
  criado_por uuid references auth.users(id) on delete cascade not null,
  comunidade_id uuid references comunidades(id) on delete set null,
  titulo text not null,
  descricao text,
  ramo text not null check (ramo in (
    'alimentacao', 'agua', 'habitacao', 'saude', 'educacao',
    'energia', 'transporte', 'comunicacao', 'outro'
  )),
  vagas integer not null default 1 check (vagas >= 1),
  prazo date,
  estado text not null default 'aberto' check (estado in ('aberto', 'em_curso', 'concluido', 'cancelado')),
  criado_em timestamptz default now()
);

create index if not exists idx_jeira_projetos_comunidade on jeira_projetos(comunidade_id);
create index if not exists idx_jeira_projetos_criado_por on jeira_projetos(criado_por);
create index if not exists idx_jeira_projetos_ramo on jeira_projetos(ramo);

create table if not exists jeira_tarefas (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid references jeira_projetos(id) on delete cascade not null,
  titulo text not null,
  concluida boolean not null default false,
  criado_em timestamptz default now()
);

create index if not exists idx_jeira_tarefas_projeto on jeira_tarefas(projeto_id);

create table if not exists jeira_candidaturas (
  id uuid primary key default uuid_generate_v4(),
  projeto_id uuid references jeira_projetos(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  mensagem text,
  estado text not null default 'pendente' check (estado in ('pendente', 'aceite', 'recusado')),
  criado_em timestamptz default now(),
  unique (projeto_id, user_id)
);

create index if not exists idx_jeira_candidaturas_projeto on jeira_candidaturas(projeto_id);
create index if not exists idx_jeira_candidaturas_user on jeira_candidaturas(user_id);

alter table jeira_projetos enable row level security;
alter table jeira_tarefas enable row level security;
alter table jeira_candidaturas enable row level security;

-- Reaproveita public.membro_de_comunidade(uuid), já criada em
-- migration_comunidades.sql.
create or replace function public.jeira_projeto_visivel(p_comunidade_id uuid, p_criado_por uuid)
returns boolean
language sql
security definer
stable
as $$
  select p_comunidade_id is null
    or p_criado_por = auth.uid()
    or public.membro_de_comunidade(p_comunidade_id);
$$;

create or replace function public.jeira_projeto_visivel_por_id(p_projeto_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.jeira_projetos p
    where p.id = p_projeto_id and public.jeira_projeto_visivel(p.comunidade_id, p.criado_por)
  );
$$;

drop policy if exists "Projetos de jeira visíveis conforme a comunidade" on jeira_projetos;
create policy "Projetos de jeira visíveis conforme a comunidade"
  on jeira_projetos for select
  using (public.jeira_projeto_visivel(comunidade_id, criado_por));

drop policy if exists "Qualquer utilizador cria um projeto de jeira" on jeira_projetos;
create policy "Qualquer utilizador cria um projeto de jeira"
  on jeira_projetos for insert
  with check (auth.uid() = criado_por);

drop policy if exists "Só quem criou gere o projeto de jeira" on jeira_projetos;
create policy "Só quem criou gere o projeto de jeira"
  on jeira_projetos for update
  using (auth.uid() = criado_por)
  with check (auth.uid() = criado_por);

drop policy if exists "Só quem criou apaga o projeto de jeira" on jeira_projetos;
create policy "Só quem criou apaga o projeto de jeira"
  on jeira_projetos for delete
  using (auth.uid() = criado_por);

drop policy if exists "Tarefas visíveis com o projeto" on jeira_tarefas;
create policy "Tarefas visíveis com o projeto"
  on jeira_tarefas for select
  using (public.jeira_projeto_visivel_por_id(projeto_id));

drop policy if exists "Só quem criou o projeto gere as tarefas" on jeira_tarefas;
create policy "Só quem criou o projeto gere as tarefas"
  on jeira_tarefas for all
  using (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()))
  with check (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()));

drop policy if exists "Candidato e criador veem as candidaturas" on jeira_candidaturas;
create policy "Candidato e criador veem as candidaturas"
  on jeira_candidaturas for select
  using (
    user_id = auth.uid()
    or exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid())
  );

drop policy if exists "Utilizador candidata-se a um projeto visível" on jeira_candidaturas;
create policy "Utilizador candidata-se a um projeto visível"
  on jeira_candidaturas for insert
  with check (auth.uid() = user_id and public.jeira_projeto_visivel_por_id(projeto_id));

drop policy if exists "Criador aceita ou recusa candidaturas" on jeira_candidaturas;
create policy "Criador aceita ou recusa candidaturas"
  on jeira_candidaturas for update
  using (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()))
  with check (exists (select 1 from jeira_projetos p where p.id = projeto_id and p.criado_por = auth.uid()));

drop policy if exists "Candidato retira a sua candidatura" on jeira_candidaturas;
create policy "Candidato retira a sua candidatura"
  on jeira_candidaturas for delete
  using (user_id = auth.uid());

-- ============================================================
-- MIGRAÇÃO: migration_sementes_roteiro.sql
-- ============================================================
-- ============================================================
-- Troca de sementes no Roteiro de Materiais: não é um módulo
-- novo — reaproveita a categoria "Sementes" (adicionada à lista
-- já existente) e as etapas já pensadas: matéria-prima = lote de
-- sementes disponível, transformação = quem está a cultivar,
-- reutilização = sementes guardadas da nova colheita.
-- Só acrescenta dois campos opcionais, próprios de sementes.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table materiais_circulares add column if not exists variedade text;
alter table materiais_circulares add column if not exists epoca_plantio text;

-- ============================================================
-- MIGRAÇÃO: migration_localidade_perfis.sql
-- ============================================================
-- ============================================================
-- Os produtores já podiam indicar a sua localidade, mas os
-- restantes utilizadores (compradores) não tinham essa opção —
-- o que deixava quem vende sem saber de onde é um comprador,
-- nem forma fácil de o contactar. Acrescenta um campo opcional
-- de localidade a todos os perfis (o contacto já é possível
-- através das mensagens internas, agora ligadas na página de
-- encomendas recebidas).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists localidade text;

-- ============================================================
-- MIGRAÇÃO: migration_mercado_servicos.sql
-- ============================================================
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

-- ============================================================
-- MIGRAÇÃO: migration_trocar_tipo_conta.sql
-- ============================================================
-- ============================================================
-- Até agora só era possível escolher entre consumidor/negócio/
-- produtor no momento do registo — uma conta já criada não tinha
-- forma de mudar de tipo. Isto acrescenta a política que falta
-- para que uma conta já autenticada possa criar a sua própria
-- linha de mensalidade (o período de teste de 60 dias) ao
-- tornar-se produtor ou negócio, tal como o trigger de registo já
-- faz — espelha a política "Produtor cria o próprio registo" já
-- existente para a tabela produtores.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador cria a sua própria mensalidade" on mensalidades;
create policy "Utilizador cria a sua própria mensalidade"
  on mensalidades for insert
  with check (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_boleias.sql
-- ============================================================
-- ============================================================
-- Nova categoria "Boleias" (partilha de viagens) no Banco de
-- Serviços — reaproveita o módulo já existente, só acrescenta a
-- categoria e um punhado de campos opcionais, próprios de uma
-- boleia, que só aparecem no formulário quando essa categoria é
-- escolhida.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias_servicos (valor, nome) values ('boleias', 'Boleias')
on conflict (valor) do nothing;

alter table boletos_servicos add column if not exists origem text;
alter table boletos_servicos add column if not exists destino text;
alter table boletos_servicos add column if not exists data_viagem date;
alter table boletos_servicos add column if not exists hora_partida time;
alter table boletos_servicos add column if not exists lugares_disponiveis integer;
alter table boletos_servicos add column if not exists custo_a_dividir numeric(10,2);

-- ============================================================
-- MIGRAÇÃO: migration_boleias_hora_chegada.sql
-- ============================================================
-- ============================================================
-- Acrescenta a hora de chegada (opcional) às boleias, a par da
-- hora de partida já existente.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists hora_chegada time;

-- ============================================================
-- MIGRAÇÃO: migration_perfil_contacto.sql
-- ============================================================
-- ============================================================
-- A edição/criação de conta só permitia indicar telefone para
-- produtores (guardado em produtores.telefone, público). Acrescenta
-- um telefone opcional a qualquer tipo de conta (guardado em
-- perfis.telefone, privado) e uma página pessoal / website
-- (público, mostrado no perfil).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists telefone text;
alter table perfis add column if not exists website text;

-- Atualiza o trigger de registo para também guardar o telefone
-- indicado por consumidores/negócios (produtores continuam a
-- guardar o telefone em produtores.telefone, como já acontecia).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tipo text := coalesce(new.raw_user_meta_data->>'tipo', 'consumidor');
  v_cooperativa text := nullif(trim(new.raw_user_meta_data->>'cooperativa_nome'), '');
begin
  insert into public.perfis (user_id, nome_exibicao, tipo, regiao, cooperativa_nome, cooperativa_confirmada, telefone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome_exibicao', split_part(new.email, '@', 1)),
    v_tipo,
    new.raw_user_meta_data->'regiao',
    v_cooperativa,
    false,
    case when v_tipo <> 'produtor' then new.raw_user_meta_data->>'telefone' else null end
  )
  on conflict (user_id) do nothing;

  if v_tipo = 'produtor' then
    -- aprovado = true: por agora a mensalidade ainda não existe (fase de
    -- teste), por isso todos os produtores ficam aprovados/visíveis desde
    -- logo. Quando a cobrança da mensalidade estiver ativa, a aprovação
    -- passa a ficar condicionada à confirmação do pagamento.
    insert into public.produtores (user_id, nome, nome_negocio, localidade, regiao, telefone, email, aprovado)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'nome', ''),
      new.raw_user_meta_data->>'nome_negocio',
      new.raw_user_meta_data->>'localidade',
      new.raw_user_meta_data->'regiao',
      new.raw_user_meta_data->>'telefone',
      new.email,
      true
    )
    on conflict (user_id) do nothing;
  end if;

  if v_tipo in ('produtor', 'negocio') then
    insert into public.mensalidades (user_id, tipo)
    values (new.id, v_tipo)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

-- ============================================================
-- MIGRAÇÃO: migration_produtos_segunda_mao.sql
-- ============================================================
-- ============================================================
-- O Mercado só permitia publicar produtos a quem tem conta de
-- produtor. Acrescenta a possibilidade de qualquer utilizador
-- vender um item pessoal em segunda mão, à semelhança de como já
-- pode publicar coisas para emprestar na Biblioteca de Coisas —
-- aqui é para vender, não emprestar.
--
-- Um produto passa a poder pertencer a um produtor (produtor_id,
-- como já acontecia) OU diretamente a um utilizador (user_id, novo)
-- — nunca aos dois. A coluna "segunda_mao" identifica estes
-- artigos pessoais nas listagens.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos alter column produtor_id drop not null;
alter table produtos add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table produtos add column if not exists segunda_mao boolean not null default false;

alter table produtos drop constraint if exists produtos_dono_unico;
alter table produtos add constraint produtos_dono_unico check (
  (produtor_id is not null and user_id is null) or
  (produtor_id is null and user_id is not null)
);

create index if not exists idx_produtos_user on produtos(user_id);

-- Um utilizador gere os seus próprios artigos em segunda mão, tal
-- como um produtor já gere os seus produtos (política existente,
-- não é afetada — as duas coexistem, cada uma cobrindo os produtos
-- com o respetivo dono preenchido).
create policy "Utilizador gere os seus artigos em segunda mão"
  on produtos for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_categoria_segunda_mao.sql
-- ============================================================
-- ============================================================
-- "Segunda mão" passa a ser uma categoria normal do Mercado,
-- escolhível na página "Novo produto/serviço" tal como qualquer
-- outra (Fruta e Legumes, Artesanato, etc.), em vez de um fluxo
-- de publicação à parte.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias (nome, slug)
  values ('Segunda Mão', 'segunda-mao')
  on conflict (slug) do nothing;

-- ============================================================
-- MIGRAÇÃO: migration_rls_categorias_mercado.sql
-- ============================================================
-- ============================================================
-- A tabela categorias (categorias do Mercado) nunca teve RLS
-- ativado no esquema base. Se a proteção "Restringir tabelas
-- públicas" tiver sido ligada no projeto Supabase sem uma política
-- de insert correspondente, criar uma categoria nova a partir do
-- formulário "Novo produto/serviço" falha silenciosamente — a
-- categoria não fica gravada e por isso não aparece na lista.
-- Este script é idempotente e seguro correr independentemente do
-- estado atual da RLS nesta tabela.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table categorias enable row level security;

drop policy if exists "Categorias do Mercado são públicas para leitura" on categorias;
create policy "Categorias do Mercado são públicas para leitura"
  on categorias for select using (true);

drop policy if exists "Qualquer utilizador autenticado pode criar categorias do Mercado" on categorias;
create policy "Qualquer utilizador autenticado pode criar categorias do Mercado"
  on categorias for insert
  with check (auth.uid() is not null);

-- ============================================================
-- MIGRAÇÃO: migration_jeira_convidados.sql
-- ============================================================
-- ============================================================
-- Permite participar numa Ajudada sem ter conta na eCo.op, através
-- do link de convite: quem participa como convidado fornece nome e
-- email em vez de iniciar sessão. Só se aplica a ajudadas públicas
-- (sem comunidade associada) — as de uma comunidade continuam a
-- exigir sessão iniciada, para manter a restrição de privacidade.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_candidaturas alter column user_id drop not null;
alter table jeira_candidaturas add column if not exists nome_convidado text;
alter table jeira_candidaturas add column if not exists email_convidado text;

alter table jeira_candidaturas drop constraint if exists jeira_candidaturas_dono_unico;
alter table jeira_candidaturas add constraint jeira_candidaturas_dono_unico check (
  (user_id is not null and nome_convidado is null and email_convidado is null) or
  (user_id is null and nome_convidado is not null and email_convidado is not null)
);

-- A restrição de unicidade (projeto_id, user_id) só faz sentido para
-- candidaturas com conta; convertida para índice parcial, para não
-- impedir vários convidados sem conta no mesmo projeto.
alter table jeira_candidaturas drop constraint if exists jeira_candidaturas_projeto_id_user_id_key;
create unique index if not exists idx_jeira_candidaturas_unico_utilizador
  on jeira_candidaturas(projeto_id, user_id) where user_id is not null;

drop policy if exists "Utilizador candidata-se a um projeto visível" on jeira_candidaturas;
create policy "Utilizador candidata-se a um projeto visível"
  on jeira_candidaturas for insert
  with check (
    (auth.uid() = user_id and public.jeira_projeto_visivel_por_id(projeto_id))
    or (
      user_id is null
      and nome_convidado is not null
      and email_convidado is not null
      and exists (
        select 1 from jeira_projetos p
        where p.id = projeto_id and p.comunidade_id is null
      )
    )
  );

-- ============================================================
-- MIGRAÇÃO: migration_jeira_data_localizacao.sql
-- ============================================================
-- ============================================================
-- Ajudadas: permite que uma ajudada dure vários dias (data de
-- início em "prazo", data de fim opcional em "data_fim") e
-- acrescenta um campo de localização.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists data_fim date;
alter table jeira_projetos add column if not exists localizacao text;

-- ============================================================
-- MIGRAÇÃO: migration_pedidos_circular.sql
-- ============================================================
-- ============================================================
-- Cria a tabela para "Pedir um material" no Roteiro de Materiais:
-- o mesmo tipo de quadro de pedidos já existente no Banco de
-- Serviços e na Biblioteca de Coisas (ver
-- migration_pedidos_servicos_biblioteca.sql), aplicado à cadeia
-- circular de materiais.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists pedidos_circular (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  titulo text not null,
  categoria text not null,
  descricao text,
  ativo boolean default true,
  criado_em timestamptz default now()
);

create index if not exists idx_pedidos_circular_ativo on pedidos_circular(ativo);

alter table pedidos_circular enable row level security;

drop policy if exists "Pedidos do roteiro ativos são públicos" on pedidos_circular;
create policy "Pedidos do roteiro ativos são públicos"
  on pedidos_circular for select using (true);

drop policy if exists "Utilizador autenticado cria pedidos do roteiro" on pedidos_circular;
create policy "Utilizador autenticado cria pedidos do roteiro"
  on pedidos_circular for insert
  with check (auth.uid() = user_id);

drop policy if exists "Autor edita o seu pedido do roteiro" on pedidos_circular;
create policy "Autor edita o seu pedido do roteiro"
  on pedidos_circular for update
  using (auth.uid() = user_id);

drop policy if exists "Autor apaga o seu pedido do roteiro" on pedidos_circular;
create policy "Autor apaga o seu pedido do roteiro"
  on pedidos_circular for delete
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_jeira_regiao.sql
-- ============================================================
-- ============================================================
-- Associa a localização de uma Ajudada a um mapa (mesmo formato
-- usado em produtores/materiais_circulares/perfis): guarda o
-- polígono desenhado, além do nome de texto já existente em
-- jeira_projetos.localizacao.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists regiao jsonb;

-- ============================================================
-- MIGRAÇÃO: migration_preferencias_seccoes_ajudadas.sql
-- ============================================================
-- ============================================================
-- Acrescenta a secção Ajudadas às preferências de secções visíveis,
-- para poder ser desativada tal como as restantes secções.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_secoes add column if not exists ajudadas boolean not null default true;

-- ============================================================
-- MIGRAÇÃO: migration_produtos_segunda_mao_constraint.sql
-- ============================================================
-- ============================================================
-- Garante, ao nível da base de dados, que um artigo publicado
-- diretamente por um utilizador (user_id preenchido) fica sempre
-- marcado como segunda_mao, e que um produto/serviço publicado por
-- um produtor (produtor_id preenchido) nunca fica marcado como
-- segunda_mao.
--
-- Antes desta migração, "segunda_mao" só era definido corretamente
-- pelo código do formulário — nada impedia gravar o valor errado
-- diretamente na base de dados (ex: um consumidor publicar um
-- artigo com segunda_mao = false).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos drop constraint if exists produtos_segunda_mao_consistente;
alter table produtos add constraint produtos_segunda_mao_consistente check (
  (user_id is not null and segunda_mao = true) or
  (produtor_id is not null and segunda_mao = false)
);

-- ============================================================
-- MIGRAÇÃO: migration_notificacao_desvalorizacao_boletos.sql
-- ============================================================
-- ============================================================
-- Notifica automaticamente cada utilizador (consumidor, negócio ou
-- produtor), por notificação na app e por email, quando o saldo de
-- boletos que não usa há algum tempo tiver desvalorizado 10%, 25%,
-- 50%, 75% ou 90% desde a última transação de uso.
--
-- - Nova categoria de preferências "boletos" (ligada por omissão,
--   como as restantes categorias importantes — só as "novidades da
--   comunidade" vêm desligadas por omissão).
-- - "ultimo_limiar_notificado" guarda o maior limiar já avisado
--   desde a última transação de uso, para não repetir o aviso a
--   cada execução da verificação periódica; é reposto a 0 sempre
--   que a carteira volta a ser usada (crédito ou débito).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table preferencias_notificacoes add column if not exists boletos boolean not null default true;
alter table preferencias_notificacoes add column if not exists boletos_email boolean not null default true;
alter table preferencias_notificacoes add column if not exists boletos_push boolean not null default true;

alter table boletos_carteiras add column if not exists ultimo_limiar_notificado numeric not null default 0;

-- ============================================================
-- MIGRAÇÃO: migration_partilha_comunidades_produtos.sql
-- ============================================================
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

-- ============================================================
-- MIGRAÇÃO: migration_partilha_comunidades_jeira.sql
-- ============================================================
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

-- ============================================================
-- MIGRAÇÃO: migration_renomear_categoria_outra.sql
-- ============================================================
-- ============================================================
-- Renomeia a categoria "Outros" do Mercado para "Outra" (concordância
-- de género com "categoria"). Não afeta os produtos já associados a
-- ela, já que a relação é feita pelo id, não pelo nome.
-- Executar no editor SQL do Supabase.
-- ============================================================

update categorias set nome = 'Outra' where nome = 'Outros' and slug = 'outros';

-- ============================================================
-- MIGRAÇÃO: migration_renomear_categoria_segunda_mao.sql
-- ============================================================
-- ============================================================
-- Renomeia a categoria "Segunda Mão" do Mercado para "2ª mão",
-- consistente com o resto da interface (separador "2ª mão", botão
-- "Adicionar artigo em 2ª mão"). Não afeta os produtos já associados
-- a ela, já que a relação é feita pelo id, não pelo nome.
-- Executar no editor SQL do Supabase.
-- ============================================================

update categorias set nome = '2ª mão' where nome = 'Segunda Mão' and slug = 'segunda-mao';

-- ============================================================
-- MIGRAÇÃO: migration_categoria_casa_quarto_biblioteca.sql
-- ============================================================
-- ============================================================
-- Nova categoria "Casa / quarto" na Biblioteca de Coisas, para
-- troca de quartos/alojamento entre membros da comunidade. Além
-- dos campos já existentes (título, descrição, fotos), acrescenta
-- campos próprios para esta categoria: localidade, capacidade e o
-- período de disponibilidade definido por quem publica (distinto
-- das datas do pedido de empréstimo, que já existiam).
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias_biblioteca (valor, nome) values
  ('casa-quarto', 'Casa / quarto')
on conflict (valor) do nothing;

alter table biblioteca_itens add column if not exists localidade text;
alter table biblioteca_itens add column if not exists capacidade_pessoas integer;
alter table biblioteca_itens add column if not exists disponivel_de date;
alter table biblioteca_itens add column if not exists disponivel_ate date;

-- ============================================================
-- MIGRAÇÃO: migration_categorias_mercado_tipo.sql
-- ============================================================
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

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_foto.sql
-- ============================================================
-- ============================================================
-- Permite às cooperativas ter uma foto de perfil, tal como já
-- acontece com as comunidades. Reutiliza o bucket "avatares" (já
-- usado para fotos de comunidades, em "comunidades/{id}/...").
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists foto_url text;

-- A função muda de assinatura (novo parâmetro), por isso é preciso
-- remover a versão antiga antes de recriar.
drop function if exists public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text);

create or replace function public.atualizar_perfil_cooperativa(
  p_cooperativa_id uuid,
  p_descricao text,
  p_localidade text,
  p_email_publico text,
  p_site text,
  p_telefone text,
  p_foto_url text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    raise exception 'Só membros confirmados desta cooperativa podem editar o perfil.';
  end if;

  update cooperativas set
    descricao = nullif(trim(p_descricao), ''),
    localidade = nullif(trim(p_localidade), ''),
    email_publico = nullif(trim(p_email_publico), ''),
    site = nullif(trim(p_site), ''),
    telefone = nullif(trim(p_telefone), ''),
    foto_url = p_foto_url
  where id = p_cooperativa_id;
end;
$$;

grant execute on function public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text, text) to authenticated;

-- ============================================================
-- MIGRAÇÃO: migration_remover_avisos_produtos.sql
-- ============================================================
-- ============================================================
-- Permite que um utilizador remova o seu próprio aviso de
-- produto pedido (tabela avisos_produtos), tal como já podia
-- remover pedidos_servicos, pedidos_biblioteca e pedidos_circular.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador remove o seu próprio aviso" on avisos_produtos;
create policy "Utilizador remove o seu próprio aviso"
  on avisos_produtos for delete
  using (auth.uid() = user_id);

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_atualizado_em_boletos_servicos.sql
-- ============================================================
-- ============================================================
-- Corrige o erro "Could not find the 'atualizado_em' column of
-- 'boletos_servicos' in the schema cache".
--
-- A tabela 'boletos_servicos' já deveria ter a coluna 'atualizado_em'
-- desde o schema base, mas em algumas bases de dados existentes essa
-- coluna nunca chegou a ser criada (schema.sql apenas descreve uma
-- instalação nova, não é reaplicado). Este script é seguro de correr
-- mesmo que a coluna já exista.
-- ============================================================

alter table boletos_servicos
  add column if not exists atualizado_em timestamptz default now();

-- Preenche o valor para registos existentes que fiquem com NULL
update boletos_servicos
set atualizado_em = criado_em
where atualizado_em is null;

-- Força o PostgREST (Supabase) a recarregar a cache do esquema, para
-- que a nova coluna fique imediatamente visível à API.
notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_remover_convites.sql
-- ============================================================
-- ============================================================
-- Remove o sistema de códigos de convite: já não é exigido nenhum
-- código para criar conta na eCo.op, por isso a tabela "convites"
-- deixou de ser usada em qualquer parte da aplicação.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop table if exists convites;

-- ============================================================
-- MIGRAÇÃO: migration_interessados_negocio.sql
-- ============================================================
-- ============================================================
-- Lista de interessados na modalidade de "Negócio" (encomendas
-- diretas e recorrentes entre negócios como restaurantes, bares,
-- cantinas, etc. e produtores, sem intermediários) — funcionalidade
-- ainda em construção. Guarda só o email de quem se quer inscrever
-- para ser avisado quando estiver disponível.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists interessados_negocio (
  id uuid primary key default uuid_generate_v4(),
  email text not null unique,
  criado_em timestamptz default now()
);

alter table interessados_negocio enable row level security;

-- Sem políticas: a RLS bloqueia tudo o que venha do browser. A inscrição faz-se
-- em /api/interessados-negocio (service role, com limite por IP) e a lista só é
-- consultável no backend. (Já não se cria o insert "with check (true)".)
drop policy if exists "Qualquer pessoa pode inscrever-se na lista de negócio" on interessados_negocio;

-- ============================================================
-- MIGRAÇÃO: migration_categoria_feedback.sql
-- ============================================================
-- ============================================================
-- Categoria do fórum "Feedback sobre a eCo.op", usada para recolher
-- comentários e sugestões de melhoria. Quando alguém cria um tópico
-- nesta categoria, a equipa (apoio@ecoop-app.com) é notificada — ver
-- app/api/notificar-feedback-forum/route.ts.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into forum_categorias (nome, slug, descricao) values
  ('Feedback sobre a eCo.op', 'feedback-ecoop', 'Comentários, sugestões de melhoria e ideias para a plataforma.')
on conflict (nome) do nothing;

-- ============================================================
-- MIGRAÇÃO: migration_economia_comunitaria.sql
-- ============================================================
-- ============================================================
-- Economia Comunitária — o que realmente aconteceu na comunidade.
--
-- 1) Atribui um "ramo" (alimentação, água, saúde, ...) a cada item,
--    através de uma tabela de mapeamento categoria -> ramo. Categorias
--    criadas livremente pelos utilizadores (ou ainda não mapeadas)
--    caem em "outro". O mapeamento é editável no editor SQL do
--    Supabase (ver exemplo no fim deste ficheiro).
-- 2) Cria a função economia_comunitaria(comunidade) que junta as
--    fontes e conta só o que foi CONCLUÍDO:
--      vendido       Mercado: encomenda concluída (não doação)
--      doado         Mercado / Roteiro: concluída com pagamento 'doacao'
--      prestado      Banco de Serviços: troca concluída
--      emprestado    Biblioteca de Coisas: empréstimo confirmado/devolvido
--      vendido       Roteiro: troca concluída (dinheiro/boletos)
--      transformado  Roteiro: publicação na etapa 'transformacao' ligada
--                    a um material de origem
--      ajudada       Ajudadas: projeto concluído
--    Um item conta para a comunidade se estiver partilhado com ela
--    (partilha_comunidades).
--
-- Porque é uma função e não uma consulta no cliente: encomendas,
-- empréstimos e trocas só são visíveis aos próprios participantes
-- (RLS). A função é SECURITY DEFINER, só responde a membros da
-- comunidade e devolve apenas totais — nunca linhas individuais.
--
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists categoria_ramo (
  origem text not null check (origem in ('mercado', 'servicos', 'biblioteca', 'roteiro')),
  categoria text not null, -- mercado: categorias.slug | servicos: categorias_servicos.valor | biblioteca: categorias_biblioteca.valor | roteiro: materiais_circulares.categoria
  ramo text not null check (ramo in (
    'alimentacao', 'agua', 'habitacao', 'saude', 'educacao',
    'energia', 'transporte', 'comunicacao', 'outro'
  )),
  primary key (origem, categoria)
);

alter table categoria_ramo enable row level security;

drop policy if exists "Mapeamento categoria-ramo é público para leitura" on categoria_ramo;
create policy "Mapeamento categoria-ramo é público para leitura"
  on categoria_ramo for select using (true);

-- Sem políticas de insert/update/delete: só se altera pelo editor SQL
-- (que ignora o RLS), ou seja, só quem administra a base de dados.

insert into categoria_ramo (origem, categoria, ramo) values
  -- Mercado (categorias.slug)
  ('mercado', 'fruta-legumes', 'alimentacao'),
  ('mercado', 'mel', 'alimentacao'),
  ('mercado', 'vinho-bebidas', 'alimentacao'),
  ('mercado', 'laticinios', 'alimentacao'),
  ('mercado', 'enchidos-carnes', 'alimentacao'),
  ('mercado', 'pao-docaria', 'alimentacao'),
  ('mercado', 'plantas-flores', 'alimentacao'),
  ('mercado', 'moveis-decoracao', 'habitacao'),
  ('mercado', 'eletrodomesticos', 'habitacao'),
  ('mercado', 'ferramentas-bricolage-2mao', 'habitacao'),
  ('mercado', 'eletronica-informatica-2mao', 'comunicacao'),
  ('mercado', 'livros-filmes-musica', 'educacao'),
  ('mercado', 'veiculos-acessorios', 'transporte'),
  ('mercado', 'limpeza', 'habitacao'),
  ('mercado', 'reparacoes-bricolage', 'habitacao'),
  ('mercado', 'explicacoes-aulas', 'educacao'),
  ('mercado', 'beleza-bem-estar', 'saude'),
  ('mercado', 'transportes-mudancas', 'transporte'),
  ('mercado', 'jardinagem-servicos', 'alimentacao'),
  ('mercado', 'cuidado-criancas-idosos', 'saude'),
  ('mercado', 'informatica-tecnologia', 'comunicacao'),
  ('mercado', 'eventos-catering', 'alimentacao'),
  -- Banco de Serviços (categorias_servicos.valor)
  ('servicos', 'criancas', 'saude'),
  ('servicos', 'idosos', 'saude'),
  ('servicos', 'aulas', 'educacao'),
  ('servicos', 'jardinagem', 'alimentacao'),
  ('servicos', 'informatica', 'comunicacao'),
  ('servicos', 'boleias', 'transporte'),
  -- Biblioteca de Coisas (categorias_biblioteca.valor)
  ('biblioteca', 'ferramentas', 'habitacao'),
  ('biblioteca', 'jardim', 'alimentacao'),
  ('biblioteca', 'cozinha', 'alimentacao'),
  ('biblioteca', 'eletronica', 'comunicacao'),
  ('biblioteca', 'casa-quarto', 'habitacao'),
  -- Roteiro de Materiais (materiais_circulares.categoria)
  ('roteiro', 'Madeira', 'habitacao'),
  ('roteiro', 'Metal', 'habitacao'),
  ('roteiro', 'Vidro', 'habitacao'),
  ('roteiro', 'Orgânico', 'alimentacao'),
  ('roteiro', 'Sementes', 'alimentacao'),
  ('roteiro', 'Eletrónica', 'comunicacao')
on conflict (origem, categoria) do nothing;

-- Tudo o que não está na tabela (Artesanato, Roupa, Desporto, categorias
-- criadas pelos utilizadores, ...) conta como 'outro' — ver coalesce abaixo.

create or replace function public.economia_comunitaria(p_comunidade_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  -- Só membros da comunidade veem os totais.
  if not public.membro_de_comunidade(p_comunidade_id) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas (o comprador confirmou a receção)
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo
    from encomendas e
    join produtos p on p.id = e.produto_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'servicos' and m.categoria = s.categoria
      ), 'outro'),
      'prestado'
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos efetivamente realizados
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'biblioteca' and m.categoria = i.categoria
      ), 'outro'),
      'emprestado'
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas (doadas ou vendidas)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações (material novo ligado ao de origem)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      'transformado'
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas (já têm ramo)
    select j.ramo, 'ajudada'
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_comunitaria(uuid) from public;
grant execute on function public.economia_comunitaria(uuid) to authenticated;

-- ------------------------------------------------------------
-- Exemplo: mudar o ramo de uma categoria (editável a qualquer momento)
--   insert into categoria_ramo (origem, categoria, ramo)
--   values ('mercado', 'artesanato', 'educacao')
--   on conflict (origem, categoria) do update set ramo = excluded.ramo;
-- ------------------------------------------------------------

-- ============================================================
-- MIGRAÇÃO: migration_jeira_horas.sql
-- ============================================================
-- ============================================================
-- Ajudadas: além das datas, permite indicar a hora de início
-- (hora_inicio) e a hora de fim (hora_fim), ambas opcionais.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_projetos add column if not exists hora_inicio time;
alter table jeira_projetos add column if not exists hora_fim time;

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_economia_comunitaria.sql
-- ============================================================
-- ============================================================
-- Correção: "Não foi possível carregar a economia desta comunidade."
--
-- A função economia_comunitaria() só é verificada quando é chamada, por
-- isso, se alguma migração de que depende ainda não foi executada (ou se
-- a função nunca chegou a ser criada), a página da comunidade mostra
-- esse erro. Este ficheiro é seguro de executar mais de uma vez:
--   1) garante as colunas de que a função depende;
--   2) (re)cria categoria_ramo e a função economia_comunitaria
--      (conteúdo de migration_economia_comunitaria.sql, abaixo);
--   3) pede ao Supabase para recarregar o esquema da API.
-- Pré-requisitos (têm de existir): migration_comunidades.sql,
-- migration_cadeia_circular.sql e migration_jeira.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table if exists produtos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists boletos_servicos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists biblioteca_itens add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists materiais_circulares add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists jeira_projetos add column if not exists partilha_comunidades uuid[] not null default '{}';
alter table if exists encomendas add column if not exists metodo_pagamento text check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao'));

-- ============================================================
-- Economia Comunitária — o que realmente aconteceu na comunidade.
--
-- 1) Atribui um "ramo" (alimentação, água, saúde, ...) a cada item,
--    através de uma tabela de mapeamento categoria -> ramo. Categorias
--    criadas livremente pelos utilizadores (ou ainda não mapeadas)
--    caem em "outro". O mapeamento é editável no editor SQL do
--    Supabase (ver exemplo no fim deste ficheiro).
-- 2) Cria a função economia_comunitaria(comunidade) que junta as
--    fontes e conta só o que foi CONCLUÍDO:
--      vendido       Mercado: encomenda concluída (não doação)
--      doado         Mercado / Roteiro: concluída com pagamento 'doacao'
--      prestado      Banco de Serviços: troca concluída
--      emprestado    Biblioteca de Coisas: empréstimo confirmado/devolvido
--      vendido       Roteiro: troca concluída (dinheiro/boletos)
--      transformado  Roteiro: publicação na etapa 'transformacao' ligada
--                    a um material de origem
--      ajudada       Ajudadas: projeto concluído
--    Um item conta para a comunidade se estiver partilhado com ela
--    (partilha_comunidades).
--
-- Porque é uma função e não uma consulta no cliente: encomendas,
-- empréstimos e trocas só são visíveis aos próprios participantes
-- (RLS). A função é SECURITY DEFINER, só responde a membros da
-- comunidade e devolve apenas totais — nunca linhas individuais.
--
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists categoria_ramo (
  origem text not null check (origem in ('mercado', 'servicos', 'biblioteca', 'roteiro')),
  categoria text not null, -- mercado: categorias.slug | servicos: categorias_servicos.valor | biblioteca: categorias_biblioteca.valor | roteiro: materiais_circulares.categoria
  ramo text not null check (ramo in (
    'alimentacao', 'agua', 'habitacao', 'saude', 'educacao',
    'energia', 'transporte', 'comunicacao', 'outro'
  )),
  primary key (origem, categoria)
);

alter table categoria_ramo enable row level security;

drop policy if exists "Mapeamento categoria-ramo é público para leitura" on categoria_ramo;
create policy "Mapeamento categoria-ramo é público para leitura"
  on categoria_ramo for select using (true);

-- Sem políticas de insert/update/delete: só se altera pelo editor SQL
-- (que ignora o RLS), ou seja, só quem administra a base de dados.

insert into categoria_ramo (origem, categoria, ramo) values
  -- Mercado (categorias.slug)
  ('mercado', 'fruta-legumes', 'alimentacao'),
  ('mercado', 'mel', 'alimentacao'),
  ('mercado', 'vinho-bebidas', 'alimentacao'),
  ('mercado', 'laticinios', 'alimentacao'),
  ('mercado', 'enchidos-carnes', 'alimentacao'),
  ('mercado', 'pao-docaria', 'alimentacao'),
  ('mercado', 'plantas-flores', 'alimentacao'),
  ('mercado', 'moveis-decoracao', 'habitacao'),
  ('mercado', 'eletrodomesticos', 'habitacao'),
  ('mercado', 'ferramentas-bricolage-2mao', 'habitacao'),
  ('mercado', 'eletronica-informatica-2mao', 'comunicacao'),
  ('mercado', 'livros-filmes-musica', 'educacao'),
  ('mercado', 'veiculos-acessorios', 'transporte'),
  ('mercado', 'limpeza', 'habitacao'),
  ('mercado', 'reparacoes-bricolage', 'habitacao'),
  ('mercado', 'explicacoes-aulas', 'educacao'),
  ('mercado', 'beleza-bem-estar', 'saude'),
  ('mercado', 'transportes-mudancas', 'transporte'),
  ('mercado', 'jardinagem-servicos', 'alimentacao'),
  ('mercado', 'cuidado-criancas-idosos', 'saude'),
  ('mercado', 'informatica-tecnologia', 'comunicacao'),
  ('mercado', 'eventos-catering', 'alimentacao'),
  -- Banco de Serviços (categorias_servicos.valor)
  ('servicos', 'criancas', 'saude'),
  ('servicos', 'idosos', 'saude'),
  ('servicos', 'aulas', 'educacao'),
  ('servicos', 'jardinagem', 'alimentacao'),
  ('servicos', 'informatica', 'comunicacao'),
  ('servicos', 'boleias', 'transporte'),
  -- Biblioteca de Coisas (categorias_biblioteca.valor)
  ('biblioteca', 'ferramentas', 'habitacao'),
  ('biblioteca', 'jardim', 'alimentacao'),
  ('biblioteca', 'cozinha', 'alimentacao'),
  ('biblioteca', 'eletronica', 'comunicacao'),
  ('biblioteca', 'casa-quarto', 'habitacao'),
  -- Roteiro de Materiais (materiais_circulares.categoria)
  ('roteiro', 'Madeira', 'habitacao'),
  ('roteiro', 'Metal', 'habitacao'),
  ('roteiro', 'Vidro', 'habitacao'),
  ('roteiro', 'Orgânico', 'alimentacao'),
  ('roteiro', 'Sementes', 'alimentacao'),
  ('roteiro', 'Eletrónica', 'comunicacao')
on conflict (origem, categoria) do nothing;

-- Tudo o que não está na tabela (Artesanato, Roupa, Desporto, categorias
-- criadas pelos utilizadores, ...) conta como 'outro' — ver coalesce abaixo.

create or replace function public.economia_comunitaria(p_comunidade_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  -- Só membros da comunidade veem os totais.
  if not public.membro_de_comunidade(p_comunidade_id) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas (o comprador confirmou a receção)
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo
    from encomendas e
    join produtos p on p.id = e.produto_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'servicos' and m.categoria = s.categoria
      ), 'outro'),
      'prestado'
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos efetivamente realizados
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'biblioteca' and m.categoria = i.categoria
      ), 'outro'),
      'emprestado'
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas (doadas ou vendidas)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações (material novo ligado ao de origem)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      'transformado'
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas (já têm ramo)
    select j.ramo, 'ajudada'
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_comunitaria(uuid) from public;
grant execute on function public.economia_comunitaria(uuid) to authenticated;

-- ------------------------------------------------------------
-- Exemplo: mudar o ramo de uma categoria (editável a qualquer momento)
--   insert into categoria_ramo (origem, categoria, ramo)
--   values ('mercado', 'artesanato', 'educacao')
--   on conflict (origem, categoria) do update set ramo = excluded.ramo;
-- ------------------------------------------------------------

-- Faz a API do Supabase reconhecer a função e as colunas acabadas de criar.
notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_economia_cooperativa.sql
-- ============================================================
-- ============================================================
-- Economia Cooperativa — o mesmo tipo de diagrama da Economia
-- Comunitária (ver migration_economia_comunitaria.sql), mas para
-- uma cooperativa, e só com o MERCADO.
--
-- Ao contrário das comunidades, na cooperativa só contam as
-- encomendas concluídas de publicações de membros confirmados da
-- cooperativa (tabela cooperativa_membros),
-- divididas em:
--   produto   categorias do separador "Produtos"
--   servico   categorias do separador "Serviços"
-- A 2ª mão não conta. Banco de Serviços, Biblioteca, Roteiro de
-- Materiais e Ajudadas também não contam para a cooperativa.
-- (Doações do Mercado contam, como encomendas concluídas.)
--
-- Inclui:
--   economia_cooperativa(coop)                 -> totais (ramo, tipo, total)
--   economia_cooperativa_atividades(coop, ramo) -> lista de atividades
--     de um ramo, com o membro que publicou (autor) e a data.
--
-- SECURITY DEFINER; só respondem a membros confirmados da cooperativa
-- e nunca devolvem quem comprou. Seguro de executar mais de uma vez.
--
-- Pré-requisitos: migration_economia_comunitaria.sql (categoria_ramo),
-- migration_categorias_mercado_tipo.sql (categorias.tipo),
-- migration_produtos_segunda_mao.sql (produtos.segunda_mao) e
-- migration_cooperativas_multiplas.sql (cooperativa_membros).
-- Executar no editor SQL do Supabase.
-- ============================================================

drop function if exists public.economia_cooperativa_atividades(uuid, text);

create or replace function public.economia_cooperativa(p_cooperativa_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_cooperativa(uuid) from public;
grant execute on function public.economia_cooperativa(uuid) to authenticated;

create or replace function public.economia_cooperativa_atividades(p_cooperativa_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.tipo, 'mercado'::text, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_cooperativa_atividades(uuid, text) from public;
grant execute on function public.economia_cooperativa_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_economia_atividades_ramo.sql
-- ============================================================
-- ============================================================
-- Economia Comunitária — lista de atividades concretas de um ramo.
-- (A versão para cooperativas está em migration_economia_cooperativa.sql.)
--
-- A função devolve uma linha por ação concluída do ramo pedido:
-- tipo, origem, item, título, data e o membro que publicou o item
-- (autor_id / autor_nome). Nunca devolve quem comprou, pediu ou
-- recebeu, apenas dados da própria publicação.
--
-- Usa exatamente as mesmas regras de economia_comunitaria() e
-- economia_cooperativa(), por isso a lista bate sempre certo com os
-- números dos diagramas. Seguro de executar mais de uma vez (apaga
-- a versão anterior, que não devolvia o autor).
--
-- Pré-requisitos: migration_economia_comunitaria.sql e
-- migration_economia_cooperativa.sql.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop function if exists public.economia_comunitaria_atividades(uuid, text);

-- ---------- Comunidade ----------
create or replace function public.economia_comunitaria_atividades(p_comunidade_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not public.membro_de_comunidade(p_comunidade_id) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo,
      'mercado'::text as origem,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'servicos' and m.categoria = s.categoria), 'outro'),
      'prestado', 'servicos', s.id, s.titulo, bt.atualizado_em, s.user_id
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos realizados
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'biblioteca' and m.categoria = i.categoria), 'outro'),
      'emprestado', 'biblioteca', i.id, i.titulo, be.atualizado_em, i.user_id
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end,
      'roteiro', mc.id, mc.titulo, tc.atualizado_em, mc.user_id
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      'transformado', 'roteiro', mc.id, mc.titulo, mc.criado_em, mc.user_id
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas
    select j.ramo, 'ajudada', 'jeira', j.id, j.titulo, j.criado_em, j.criado_por
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.tipo, ev.origem, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_comunitaria_atividades(uuid, text) from public;
grant execute on function public.economia_comunitaria_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_pedidos_entrada.sql
-- ============================================================
-- ============================================================
-- Entrar numa cooperativa / Registar cooperativa.
--
-- 1) cooperativa_pedidos: pedidos de entrada de um utilizador numa
--    cooperativa já existente. Cada pedido tem um token secreto,
--    enviado por email à cooperativa (cooperativas.email_publico),
--    que permite confirmar ou rejeitar sem ter conta na eCo.op.
-- 2) cooperativa_registos: pedidos para registar uma cooperativa
--    nova, com os dados de contacto, à espera de um administrador
--    (em /admin/cooperativas). Ao confirmar, a cooperativa é criada
--    com estes dados.
--
-- Só o servidor (service role) escreve nestas tabelas; cada
-- utilizador só consegue ler os seus próprios pedidos.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists cooperativa_pedidos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  cooperativa_id uuid references cooperativas(id) on delete cascade not null,
  token text not null unique,
  estado text not null default 'pendente' check (estado in ('pendente', 'confirmado', 'rejeitado')),
  enviado_para text,
  criado_em timestamptz default now(),
  respondido_em timestamptz
);

create index if not exists idx_cooperativa_pedidos_user on cooperativa_pedidos(user_id);

alter table cooperativa_pedidos enable row level security;

drop policy if exists "Utilizador vê os seus pedidos de entrada" on cooperativa_pedidos;
create policy "Utilizador vê os seus pedidos de entrada"
  on cooperativa_pedidos for select using (user_id = auth.uid());

create table if not exists cooperativa_registos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  nome text not null,
  email text not null,
  localidade text,
  descricao text,
  estado text not null default 'pendente' check (estado in ('pendente', 'confirmado', 'rejeitado')),
  criado_em timestamptz default now()
);

create index if not exists idx_cooperativa_registos_user on cooperativa_registos(user_id);

alter table cooperativa_registos enable row level security;

drop policy if exists "Utilizador vê os seus registos de cooperativa" on cooperativa_registos;
create policy "Utilizador vê os seus registos de cooperativa"
  on cooperativa_registos for select using (user_id = auth.uid());

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_cooperativas_multiplas.sql
-- ============================================================
-- ============================================================
-- Várias cooperativas por pessoa + localização das cooperativas.
--
-- Até aqui cada perfil só tinha UMA cooperativa (perfis.cooperativa_id).
-- Passa a existir cooperativa_membros: uma linha por pessoa e por
-- cooperativa de que é membro confirmado.
--
-- Os campos perfis.cooperativa_* continuam a existir, mas passam a
-- refletir só a cooperativa "principal" (a mais antiga), mantida
-- automaticamente por um trigger. Assim, o que ainda os usa (selos,
-- filtros, desconto de produtor...) continua a funcionar sem mudanças.
--
-- Inclui ainda:
--  - membro_confirmado_da_cooperativa() e mesma_cooperativa_confirmada()
--    a olharem para TODAS as cooperativas da pessoa;
--  - cooperativas.ponto / cooperativa_registos.ponto (mapa).
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase ANTES de migration_economia_cooperativa.sql.
-- ============================================================

create table if not exists cooperativa_membros (
  user_id uuid not null references perfis(user_id) on delete cascade,
  cooperativa_id uuid not null references cooperativas(id) on delete cascade,
  coberto boolean not null default false,
  criado_em timestamptz not null default now(),
  primary key (user_id, cooperativa_id)
);

create index if not exists idx_cooperativa_membros_cooperativa on cooperativa_membros(cooperativa_id);

alter table cooperativa_membros enable row level security;

-- A pertença é visível a quem tem sessão (a lista de membros já é mostrada
-- na página da cooperativa). Só o servidor (service role) escreve.
drop policy if exists "Membros de cooperativas são visíveis a quem tem sessão" on cooperativa_membros;
create policy "Membros de cooperativas são visíveis a quem tem sessão"
  on cooperativa_membros for select to authenticated using (true);

-- Passa para a nova tabela quem já estava confirmado.
insert into cooperativa_membros (user_id, cooperativa_id, coberto)
select p.user_id, p.cooperativa_id, coalesce(p.cooperativa_coberto, false)
from perfis p
where p.cooperativa_confirmada = true and p.cooperativa_id is not null
on conflict (user_id, cooperativa_id) do nothing;

-- Mantém perfis.cooperativa_* = cooperativa principal (a mais antiga).
create or replace function public.sincronizar_cooperativa_principal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
  v_coop uuid;
  v_nome text;
  v_coberto boolean;
begin
  select m.cooperativa_id, c.nome, m.coberto
    into v_coop, v_nome, v_coberto
  from cooperativa_membros m
  join cooperativas c on c.id = m.cooperativa_id
  where m.user_id = v_user
  order by m.criado_em, c.nome
  limit 1;

  if v_coop is null then
    update perfis
    set cooperativa_id = null, cooperativa_confirmada = false, cooperativa_coberto = false, cooperativa_nome = null
    where user_id = v_user;
  else
    update perfis
    set cooperativa_id = v_coop, cooperativa_nome = v_nome, cooperativa_confirmada = true, cooperativa_coberto = v_coberto
    where user_id = v_user;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_sincronizar_cooperativa_principal on cooperativa_membros;
create trigger trg_sincronizar_cooperativa_principal
  after insert or update or delete on cooperativa_membros
  for each row execute function public.sincronizar_cooperativa_principal();

-- Quem está a ver é membro confirmado desta cooperativa?
create or replace function public.membro_confirmado_da_cooperativa(p_cooperativa_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from cooperativa_membros
    where user_id = auth.uid() and cooperativa_id = p_cooperativa_id
  );
$$;

-- Quem está a ver partilha alguma cooperativa (confirmada) com o dono?
create or replace function public.mesma_cooperativa_confirmada(dono_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from cooperativa_membros a
    join cooperativa_membros b on a.cooperativa_id = b.cooperativa_id
    where a.user_id = auth.uid() and b.user_id = dono_id
  );
$$;

-- Localização no mapa (lat/lng) das cooperativas e dos pedidos de registo.
alter table cooperativas add column if not exists ponto jsonb;
alter table cooperativa_registos add column if not exists ponto jsonb;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_ramos.sql
-- ============================================================
-- ============================================================
-- Ramos da cooperativa (Código Cooperativo, Lei n.º 119/2015, art. 4.º).
-- Escolha múltipla: guarda os slugs dos ramos (ver lib/ramosCooperativa.ts).
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists ramos text[] not null default '{}';
alter table cooperativa_registos add column if not exists ramos text[] not null default '{}';

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_comunidades_administradores.sql
-- ============================================================
-- ============================================================
-- Administradores de comunidade.
--  - Quem criou a comunidade (comunidades.criado_por) é o fundador e é
--    sempre administrador.
--  - O fundador pode nomear (e deixar de nomear) outros membros como
--    administradores (comunidade_membros.e_admin).
--  - Só os administradores podem eliminar a comunidade e remover membros:
--      * o fundador pode remover qualquer membro;
--      * um administrador pode remover membros que não sejam administradores.
--  - Qualquer pessoa continua a poder sair da comunidade por si.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de migration_comunidades.sql).
-- ============================================================

alter table comunidade_membros add column if not exists e_admin boolean not null default false;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for o fundador.
create or replace function public.fundador_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id and c.criado_por = p_user
  );
$$;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for fundador ou
-- administrador nomeado.
create or replace function public.admin_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.fundador_de_comunidade(p_comunidade_id, p_user)
    or exists (
      select 1 from public.comunidade_membros m
      where m.comunidade_id = p_comunidade_id and m.user_id = p_user and m.e_admin = true
    );
$$;

-- Eliminar a comunidade: fundador ou administradores.
drop policy if exists "Fundador apaga a comunidade" on comunidades;
drop policy if exists "Administradores apagam a comunidade" on comunidades;
create policy "Administradores apagam a comunidade"
  on comunidades for delete
  using (public.admin_de_comunidade(id));

-- Entrar: ninguém se pode nomear administrador ao entrar.
drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and coalesce(e_admin, false) = false
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
  );

-- Sair / remover membros.
drop policy if exists "Utilizador sai de uma comunidade" on comunidade_membros;
drop policy if exists "Sair ou remover membro da comunidade" on comunidade_membros;
create policy "Sair ou remover membro da comunidade"
  on comunidade_membros for delete
  using (
    user_id = auth.uid()
    or public.fundador_de_comunidade(comunidade_id)
    or (
      public.admin_de_comunidade(comunidade_id)
      and not public.admin_de_comunidade(comunidade_id, user_id)
    )
  );

-- Nomear / deixar de nomear administradores: só o fundador.
drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
create policy "Fundador nomeia administradores"
  on comunidade_membros for update
  using (public.fundador_de_comunidade(comunidade_id))
  with check (public.fundador_de_comunidade(comunidade_id));

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_fundir_cooperativas.sql
-- ============================================================
-- ============================================================
-- Cooperativas duplicadas: como fundir e como evitar.
--
-- 1) normalizar_nome_cooperativa(): nome sem diferenças de maiúsculas,
--    espaços ou tipo de apóstrofo (T'inspirar = T’Inspirar).
-- 2) fundir_cooperativas(manter, remover): passa membros, pedidos,
--    mensagens e dados para a cooperativa a manter e apaga a outra.
--    Só pode ser chamada pelo servidor (service role) ou no editor SQL.
-- 3) Índice único no nome normalizado: impede novas duplicadas.
--    Só é criado se já não houver duplicadas — se houver, funde-as
--    primeiro (painel Admin > Cooperativas, ou SQL) e volta a correr
--    este ficheiro.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists ponto jsonb;
alter table cooperativas add column if not exists ramos text[] not null default '{}';
alter table cooperativa_registos add column if not exists ponto jsonb;
alter table cooperativa_registos add column if not exists ramos text[] not null default '{}';

create or replace function public.normalizar_nome_cooperativa(p_nome text)
returns text
language sql
immutable
as $$
  select lower(btrim(regexp_replace(
    translate(coalesce(p_nome, ''), E'\u2019\u2018\u00b4\u0060\u2032', repeat(chr(39), 5)),
    '\s+', ' ', 'g'
  )));
$$;

create or replace function public.fundir_cooperativas(p_manter uuid, p_remover uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_manter cooperativas%rowtype;
  v_remover cooperativas%rowtype;
begin
  if p_manter is null or p_remover is null or p_manter = p_remover then
    raise exception 'Escolhe duas cooperativas diferentes.';
  end if;

  select * into v_manter from cooperativas where id = p_manter for update;
  if not found then raise exception 'A cooperativa a manter não existe.'; end if;
  select * into v_remover from cooperativas where id = p_remover for update;
  if not found then raise exception 'A cooperativa a fundir não existe.'; end if;

  -- A cobrança (Stripe) fica ligada ao id da cooperativa: a que tem
  -- subscrição tem de ser a que se mantém.
  if v_remover.stripe_subscription_id is not null then
    raise exception 'A cooperativa a remover tem uma subscrição Stripe. Mantém essa e funde a outra nela (ou cancela primeiro a subscrição).';
  end if;

  -- Membros (a cobertura de mensalidade fica se alguma das duas a tinha).
  -- O trigger sincronizar_cooperativa_principal atualiza os perfis.
  insert into cooperativa_membros (user_id, cooperativa_id, coberto, criado_em)
  select user_id, p_manter, coberto, criado_em
  from cooperativa_membros
  where cooperativa_id = p_remover
  on conflict (user_id, cooperativa_id)
  do update set coberto = cooperativa_membros.coberto or excluded.coberto;

  delete from cooperativa_membros where cooperativa_id = p_remover;

  -- Pedidos de entrada e mensagens do grupo.
  update cooperativa_pedidos set cooperativa_id = p_manter where cooperativa_id = p_remover;
  update mensagens_cooperativa set cooperativa_id = p_manter where cooperativa_id = p_remover;

  -- Pedidos ainda por confirmar que usam o nome da cooperativa removida.
  update perfis
    set cooperativa_nome = v_manter.nome
    where cooperativa_nome is not null
      and public.normalizar_nome_cooperativa(cooperativa_nome) = public.normalizar_nome_cooperativa(v_remover.nome);
  update cooperativa_registos
    set nome = v_manter.nome
    where estado = 'pendente'
      and public.normalizar_nome_cooperativa(nome) = public.normalizar_nome_cooperativa(v_remover.nome);

  -- Dados: a cooperativa mantida guarda o que já tem e fica com o que lhe falta.
  update cooperativas set
    descricao = coalesce(nullif(descricao, ''), v_remover.descricao),
    localidade = coalesce(nullif(localidade, ''), v_remover.localidade),
    email_publico = coalesce(nullif(email_publico, ''), v_remover.email_publico),
    site = coalesce(nullif(site, ''), v_remover.site),
    telefone = coalesce(nullif(telefone, ''), v_remover.telefone),
    foto_url = coalesce(nullif(foto_url, ''), v_remover.foto_url),
    ponto = coalesce(ponto, v_remover.ponto),
    email_faturacao = coalesce(nullif(email_faturacao, ''), v_remover.email_faturacao),
    ramos = (
      select coalesce(array_agg(distinct r order by r), '{}')
      from unnest(coalesce(ramos, '{}') || coalesce(v_remover.ramos, '{}')) as r
    )
  where id = p_manter;

  delete from cooperativas where id = p_remover;
end;
$$;

revoke all on function public.fundir_cooperativas(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fundir_cooperativas(uuid, uuid) to service_role;

-- Prevenção: nomes iguais (depois de normalizados) deixam de ser possíveis.
do $$
begin
  if exists (
    select 1 from cooperativas
    group by public.normalizar_nome_cooperativa(nome)
    having count(*) > 1
  ) then
    raise notice 'Ainda existem cooperativas duplicadas: funde-as e volta a correr este ficheiro para criar o índice único.';
  else
    create unique index if not exists idx_cooperativas_nome_normalizado
      on cooperativas (public.normalizar_nome_cooperativa(nome));
  end if;
end;
$$;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_cooperativas_rede_integral.sql
-- ============================================================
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
     null,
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
     null,
     'https://coop99.pt/',
     null,
     array['agricola','comercializacao','consumo','cultura','habitacao-construcao','servicos','solidariedade-social'],
     null::jsonb),

    ('Converge Cooperativa da Cova da Beira',
     'Cooperativa integral para o desenvolvimento sustentável da Cova da Beira: cooperação entre produtores locais, organizações e comunidade, com práticas regenerativas.',
     'Fundão (Cova da Beira)',
     null,
     'https://covadabeiraconverge.pt/converge-cooperativa-da-cova-da-beira/',
     null,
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
     null,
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
     null,
     'https://www.instagram.com/regenerativa_coop_integral/',
     null,
     array['consumo','cultura','ensino','servicos'],
     '{"lat": 37.7098, "lng": -8.6567}'::jsonb),

    ('Rizoma',
     'Rizoma Cooperativa Integral: cooperativa multissectorial sem fins lucrativos, sediada no bairro dos Anjos, em Lisboa, com projetos autogeridos de base comunitária.',
     'R. José Estêvão 4B, 1150-202 Lisboa',
     null,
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

-- ============================================================
-- MIGRAÇÃO: migration_cooperativa_registos_foto.sql
-- ============================================================
-- ============================================================
-- Permite indicar o logo/foto da cooperativa já no pedido de
-- registo. Quando um administrador confirma o pedido, o logo
-- passa para cooperativas.foto_url.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativa_registos add column if not exists foto_url text;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_administradores_cooperativa.sql
-- ============================================================
-- ============================================================
-- Administradores de cooperativa.
--  - Os pedidos de entrada numa cooperativa passam a ser confirmados
--    ou rejeitados pelos administradores dessa cooperativa (e não
--    pela administração geral da eCo.op).
--  - Quem regista uma cooperativa nova (confirmada pela administração
--    geral) fica como primeiro administrador.
--  - Um administrador pode nomear outros membros como administradores.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativa_membros add column if not exists e_admin boolean not null default false;

-- Verdadeiro se p_user (por omissão, quem está a pedir) for administrador da cooperativa.
create or replace function public.admin_de_cooperativa(p_cooperativa_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativa_membros m
    where m.cooperativa_id = p_cooperativa_id and m.user_id = p_user and m.e_admin = true
  );
$$;

-- 1) Quem registou a cooperativa (pedido de registo confirmado em cooperativa_registos)
--    passa a administrador, se for membro. Requer normalizar_nome_cooperativa()
--    (migration_fundir_cooperativas.sql).
update cooperativa_membros m
set e_admin = true
from cooperativa_registos r
join cooperativas c on public.normalizar_nome_cooperativa(c.nome) = public.normalizar_nome_cooperativa(r.nome)
where r.estado = 'confirmado'
  and m.cooperativa_id = c.id
  and m.user_id = r.user_id;

-- 2) Cooperativas que já existiam e ainda não têm nenhum administrador: o membro
-- mais antigo passa a administrador. Esta parte é um palpite: cooperativas criadas
-- antes dos registos (ex.: a partir do nome escrito no perfil) não guardam quem as criou.
-- Se não quiseres este palpite, apaga este bloco: essas cooperativas ficam sem
-- administradores e a administração geral confirma os pedidos de entrada.
update cooperativa_membros m
set e_admin = true
from (
  select distinct on (cooperativa_id) cooperativa_id, user_id
  from cooperativa_membros
  order by cooperativa_id, criado_em, user_id
) primeiro
where m.cooperativa_id = primeiro.cooperativa_id
  and m.user_id = primeiro.user_id
  and not exists (
    select 1 from cooperativa_membros x
    where x.cooperativa_id = m.cooperativa_id and x.e_admin = true
  );

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_fundador_cooperativa.sql
-- ============================================================
-- ============================================================
-- Fundador da cooperativa (como nas comunidades).
--  - Quem regista a cooperativa é o fundador e é sempre administrador.
--  - Só o fundador nomeia (e deixa de nomear) outros administradores.
-- Executar depois de migration_administradores_cooperativa.sql.
-- Seguro de executar mais de uma vez.
-- ============================================================

alter table cooperativas add column if not exists criado_por uuid references auth.users(id) on delete set null;

-- 1) Fundador = quem registou a cooperativa (pedido de registo confirmado), se se souber.
update cooperativas c
set criado_por = x.user_id
from (
  select distinct on (public.normalizar_nome_cooperativa(nome)) public.normalizar_nome_cooperativa(nome) as chave, user_id
  from cooperativa_registos
  where estado = 'confirmado'
  order by public.normalizar_nome_cooperativa(nome), criado_em
) x
where public.normalizar_nome_cooperativa(c.nome) = x.chave;

-- O fundador é sempre administrador (se for membro).
update cooperativa_membros m
set e_admin = true
from cooperativas c
where c.id = m.cooperativa_id and c.criado_por = m.user_id and m.e_admin = false;

-- 2) As restantes: o administrador mais antigo (o que a migração anterior designou).
update cooperativas c
set criado_por = x.user_id
from (
  select distinct on (cooperativa_id) cooperativa_id, user_id
  from cooperativa_membros
  where e_admin = true
  order by cooperativa_id, criado_em, user_id
) x
where c.id = x.cooperativa_id and c.criado_por is null;

create or replace function public.fundador_de_cooperativa(p_cooperativa_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativas c
    where c.id = p_cooperativa_id and c.criado_por = p_user
  );
$$;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_admin_ver_economia_cooperativa.sql
-- ============================================================
-- ============================================================
-- O administrador da eCo.op (perfis.eh_admin) passa a poder ver a
-- Economia Cooperativa (diagrama e lista de atividades) de qualquer
-- cooperativa, mesmo sem ser membro. Os membros continuam a ver a da
-- sua cooperativa e as outras pessoas continuam sem acesso.
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase DEPOIS de migration_economia_cooperativa.sql.
-- ============================================================

create or replace function public.eh_admin_da_app()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and eh_admin = true);
$$;

revoke all on function public.eh_admin_da_app() from public;
grant execute on function public.eh_admin_da_app() to authenticated;

create or replace function public.economia_cooperativa(p_cooperativa_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_confirmado_da_cooperativa(p_cooperativa_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_cooperativa(uuid) from public;
grant execute on function public.economia_cooperativa(uuid) to authenticated;

create or replace function public.economia_cooperativa_atividades(p_cooperativa_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_confirmado_da_cooperativa(p_cooperativa_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with membros as (
    select cm.user_id
    from cooperativa_membros cm
    where cm.cooperativa_id = p_cooperativa_id
  ),
  cats as (
    select pc.produto_id, pc.categoria_id from produto_categorias pc
    union
    select p2.id, p2.categoria_id from produtos p2 where p2.categoria_id is not null
  ),
  eventos as (
    select
      coalesce((
        select m.ramo
        from cats x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        where x.produto_id = p.id
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'servicos'
      ) then 'servico' else 'produto' end as tipo,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.segunda_mao = false
      and not exists (
        select 1 from cats x join categorias c on c.id = x.categoria_id
        where x.produto_id = p.id and c.tipo = 'segunda-mao'
      )
      and pr.user_id in (select user_id from membros)
  )
  select ev.tipo, 'mercado'::text, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_cooperativa_atividades(uuid, text) from public;
grant execute on function public.economia_cooperativa_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_so_admin_geral_destitui.sql
-- ============================================================
-- ============================================================
-- Só o administrador geral da eCo.op (apoio@ecoop-app.com) pode
-- retirar o título de administrador a um membro de uma comunidade
-- ou de uma cooperativa.
--
--  - A conta apoio@ecoop-app.com fica marcada como administradora
--    geral (perfis.eh_admin = true).
--  - Nas comunidades, o fundador continua a poder NOMEAR administradores
--    (e_admin passa a true), mas já não consegue pôr e_admin a false:
--    a destituição faz-se pela rota /api/comunidade/destituir-admin,
--    que só aceita administradores gerais.
--  - Nas cooperativas a regra é aplicada na rota /api/cooperativa/definir-admin.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de migration_admin_cooperativa.sql e migration_comunidades_administradores.sql).
-- ============================================================

update perfis set eh_admin = true
where user_id = (select id from auth.users where lower(email) = 'apoio@ecoop-app.com');

drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
create policy "Fundador nomeia administradores"
  on comunidade_membros for update
  using (public.fundador_de_comunidade(comunidade_id))
  with check (public.fundador_de_comunidade(comunidade_id) and e_admin = true);

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_admin_geral_ve_comunidades.sql
-- ============================================================
-- ============================================================
-- O administrador geral da eCo.op (perfis.eh_admin) passa a poder VER
-- qualquer comunidade (dados, membros e Economia Comunitária), mesmo
-- sem ser membro, para poder destituir administradores e remover
-- membros (feito por rotas /api/comunidade/... com permissões de serviço).
-- Só leitura: não vê as mensagens do grupo nem as publicações partilhadas.
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- depois de migration_corrigir_economia_comunitaria.sql e
-- migration_economia_atividades_ramo.sql.
-- ============================================================

create or replace function public.eh_admin_da_app()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.perfis where user_id = auth.uid() and eh_admin = true);
$$;

revoke all on function public.eh_admin_da_app() from public;
grant execute on function public.eh_admin_da_app() to authenticated;

drop policy if exists "Administrador geral vê as comunidades" on comunidades;
create policy "Administrador geral vê as comunidades"
  on comunidades for select
  using (public.eh_admin_da_app());

drop policy if exists "Administrador geral vê os membros das comunidades" on comunidade_membros;
create policy "Administrador geral vê os membros das comunidades"
  on comunidade_membros for select
  using (public.eh_admin_da_app());

create or replace function public.economia_comunitaria(p_comunidade_id uuid)
returns table (ramo text, tipo text, total bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  -- Só membros da comunidade veem os totais.
  if not (public.membro_de_comunidade(p_comunidade_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas (o comprador confirmou a receção)
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo
    from encomendas e
    join produtos p on p.id = e.produto_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'servicos' and m.categoria = s.categoria
      ), 'outro'),
      'prestado'
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos efetivamente realizados
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'biblioteca' and m.categoria = i.categoria
      ), 'outro'),
      'emprestado'
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas (doadas ou vendidas)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações (material novo ligado ao de origem)
    select
      coalesce((
        select m.ramo from categoria_ramo m
        where m.origem = 'roteiro' and m.categoria = mc.categoria
      ), 'outro'),
      'transformado'
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas (já têm ramo)
    select j.ramo, 'ajudada'
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.ramo, ev.tipo, count(*)::bigint
  from eventos ev
  group by ev.ramo, ev.tipo;
end;
$$;

revoke all on function public.economia_comunitaria(uuid) from public;
grant execute on function public.economia_comunitaria(uuid) to authenticated;

create or replace function public.economia_comunitaria_atividades(p_comunidade_id uuid, p_ramo text)
returns table (tipo text, origem text, item_id uuid, titulo text, data timestamptz, autor_id uuid, autor_nome text)
language plpgsql
security definer
stable
set search_path = public
as $$
#variable_conflict use_column
begin
  if not (public.membro_de_comunidade(p_comunidade_id) or public.eh_admin_da_app()) then
    return;
  end if;

  return query
  with eventos as (
    -- Mercado: encomendas concluídas
    select
      coalesce((
        select m.ramo
        from (
          select pc.categoria_id from produto_categorias pc where pc.produto_id = p.id
          union
          select p.categoria_id where p.categoria_id is not null
        ) x
        join categorias c on c.id = x.categoria_id
        join categoria_ramo m on m.origem = 'mercado' and m.categoria = c.slug
        order by (m.ramo = 'outro'), c.nome
        limit 1
      ), 'outro') as ramo,
      case when e.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end as tipo,
      'mercado'::text as origem,
      p.id as item_id,
      p.titulo as titulo,
      e.atualizado_em as data,
      pr.user_id as autor_id
    from encomendas e
    join produtos p on p.id = e.produto_id
    join produtores pr on pr.id = p.produtor_id
    where e.estado = 'concluida'
      and p.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Banco de Serviços: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'servicos' and m.categoria = s.categoria), 'outro'),
      'prestado', 'servicos', s.id, s.titulo, bt.atualizado_em, s.user_id
    from boletos_trocas bt
    join boletos_servicos s on s.id = bt.servico_id
    where bt.estado = 'concluida'
      and s.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Biblioteca de Coisas: empréstimos realizados
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'biblioteca' and m.categoria = i.categoria), 'outro'),
      'emprestado', 'biblioteca', i.id, i.titulo, be.atualizado_em, i.user_id
    from biblioteca_emprestimos be
    join biblioteca_itens i on i.id = be.item_id
    where be.estado in ('emprestado', 'devolvido')
      and i.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: trocas concluídas
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      case when tc.metodo_pagamento = 'doacao' then 'doado' else 'vendido' end,
      'roteiro', mc.id, mc.titulo, tc.atualizado_em, mc.user_id
    from trocas_circulares tc
    join materiais_circulares mc on mc.id = tc.material_id
    where tc.estado = 'concluida'
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Roteiro de Materiais: transformações
    select coalesce((select m.ramo from categoria_ramo m where m.origem = 'roteiro' and m.categoria = mc.categoria), 'outro'),
      'transformado', 'roteiro', mc.id, mc.titulo, mc.criado_em, mc.user_id
    from materiais_circulares mc
    where mc.etapa = 'transformacao'
      and mc.origem_id is not null
      and mc.partilha_comunidades @> array[p_comunidade_id]

    union all

    -- Ajudadas concluídas
    select j.ramo, 'ajudada', 'jeira', j.id, j.titulo, j.criado_em, j.criado_por
    from jeira_projetos j
    where j.estado = 'concluido'
      and j.partilha_comunidades @> array[p_comunidade_id]
  )
  select ev.tipo, ev.origem, ev.item_id, ev.titulo, ev.data, ev.autor_id, pf.nome_exibicao
  from eventos ev
  left join perfis pf on pf.user_id = ev.autor_id
  where ev.ramo = p_ramo
  order by ev.data desc nulls last;
end;
$$;

revoke all on function public.economia_comunitaria_atividades(uuid, text) from public;
grant execute on function public.economia_comunitaria_atividades(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_remover_estatuto_fundador.sql
-- ============================================================
-- ============================================================
-- Remove o estatuto de "fundador" das comunidades e das cooperativas.
--
--  - Quem criou uma comunidade/cooperativa deixa de ter privilégios
--    próprios: fica apenas como administrador (e_admin = true), como
--    qualquer outro administrador.
--  - Comunidades: qualquer administrador pode editar a comunidade,
--    gerar novo código de convite, nomear administradores, remover
--    membros que não sejam administradores e eliminar a comunidade.
--    Só o administrador geral da eCo.op destitui administradores
--    (rota /api/comunidade/destituir-admin) e remove administradores.
--  - Cooperativas: a mesma regra é aplicada nas rotas
--    /api/cooperativa/definir-admin e /api/cooperativa/remover-membro.
--  - As colunas comunidades.criado_por e cooperativas.criado_por
--    mantêm-se apenas como registo de quem criou; já não dão permissões.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do Supabase
-- (depois de todas as migrações anteriores).
-- ============================================================

-- 1) Quem era fundador/a de uma comunidade passa a administrador/a explícito/a
--    (antes era administrador de forma implícita).
update comunidade_membros m
set e_admin = true
from comunidades c
where c.id = m.comunidade_id and c.criado_por = m.user_id and m.e_admin = false;

-- 2) Funções auxiliares.
-- Verdadeiro se a comunidade ainda não tem membros (momento da criação).
create or replace function public.comunidade_sem_membros(p_comunidade_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select not exists (
    select 1 from public.comunidade_membros m where m.comunidade_id = p_comunidade_id
  );
$$;

-- Administrador de comunidade = membro com e_admin = true (já não há fundador implícito).
create or replace function public.admin_de_comunidade(p_comunidade_id uuid, p_user uuid default auth.uid())
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.comunidade_membros m
    where m.comunidade_id = p_comunidade_id and m.user_id = p_user and m.e_admin = true
  );
$$;

-- Código de convite válido. Quem criou a comunidade só entra sem código no
-- momento da criação (enquanto não há membros); depois precisa do código como
-- qualquer pessoa.
create or replace function public.codigo_convite_valido(p_comunidade_id uuid, p_codigo text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.comunidades c
    where c.id = p_comunidade_id
      and (
        (c.criado_por = auth.uid() and public.comunidade_sem_membros(c.id))
        or c.codigo_convite = upper(trim(coalesce(p_codigo, '')))
      )
  );
$$;

-- 3) Políticas de comunidades.
drop policy if exists "Membros veem as suas comunidades" on comunidades;
create policy "Membros veem as suas comunidades"
  on comunidades for select
  using (
    public.membro_de_comunidade(id)
    or (criado_por = auth.uid() and public.comunidade_sem_membros(id))
  );

drop policy if exists "Fundador atualiza a comunidade" on comunidades;
drop policy if exists "Administradores atualizam a comunidade" on comunidades;
create policy "Administradores atualizam a comunidade"
  on comunidades for update
  using (public.admin_de_comunidade(id))
  with check (public.admin_de_comunidade(id));

-- (a política "Administradores apagam a comunidade" já usa admin_de_comunidade)

-- 4) Políticas de comunidade_membros.
-- Entrar: ninguém se nomeia administrador ao entrar, exceto quem cria a
-- comunidade, que entra como primeiro administrador.
drop policy if exists "Utilizador entra numa comunidade com código válido" on comunidade_membros;
create policy "Utilizador entra numa comunidade com código válido"
  on comunidade_membros for insert
  with check (
    auth.uid() = user_id
    and public.codigo_convite_valido(comunidade_id, codigo_usado)
    and (
      coalesce(e_admin, false) = false
      or (
        public.comunidade_sem_membros(comunidade_id)
        and exists (
          select 1 from public.comunidades c
          where c.id = comunidade_id and c.criado_por = auth.uid()
        )
      )
    )
  );

-- Sair / remover membros: cada pessoa pode sair; um administrador remove
-- membros que não sejam administradores.
drop policy if exists "Sair ou remover membro da comunidade" on comunidade_membros;
create policy "Sair ou remover membro da comunidade"
  on comunidade_membros for delete
  using (
    user_id = auth.uid()
    or (
      public.admin_de_comunidade(comunidade_id)
      and not public.admin_de_comunidade(comunidade_id, user_id)
    )
  );

-- Nomear administradores: qualquer administrador (só pode pôr e_admin a true;
-- destituir é feito pela rota do administrador geral).
drop policy if exists "Fundador nomeia administradores" on comunidade_membros;
drop policy if exists "Administradores nomeiam administradores" on comunidade_membros;
create policy "Administradores nomeiam administradores"
  on comunidade_membros for update
  using (public.admin_de_comunidade(comunidade_id))
  with check (public.admin_de_comunidade(comunidade_id) and e_admin = true);

-- 5) Já nada depende das funções de fundador.
drop function if exists public.fundador_de_comunidade(uuid, uuid);
drop function if exists public.fundador_de_cooperativa(uuid, uuid);

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_forum_comunidades.sql
-- ============================================================
-- Tópicos do fórum exclusivos de uma comunidade.
-- Um tópico com comunidade_id preenchido só é visto (e respondido) pelos
-- membros dessa comunidade e pelo autor; sem comunidade_id continua público.
-- Correr no SQL Editor do Supabase.

alter table forum_topicos
  add column if not exists comunidade_id uuid references comunidades(id) on delete cascade;

create index if not exists idx_forum_topicos_comunidade on forum_topicos(comunidade_id);

-- Ver tópicos: públicos, ou da minha comunidade, ou meus.
drop policy if exists "Tópicos são públicos" on forum_topicos;
drop policy if exists "Tópicos públicos ou da minha comunidade" on forum_topicos;
create policy "Tópicos públicos ou da minha comunidade"
  on forum_topicos for select
  using (
    comunidade_id is null
    or auth.uid() = autor_id
    or public.utilizador_em_alguma_comunidade(array[comunidade_id])
  );

-- Criar tópicos: para uma comunidade, só quem é membro.
drop policy if exists "Utilizador autenticado cria tópicos" on forum_topicos;
create policy "Utilizador autenticado cria tópicos"
  on forum_topicos for insert
  with check (
    auth.uid() = autor_id
    and (comunidade_id is null or public.utilizador_em_alguma_comunidade(array[comunidade_id]))
  );

-- Respostas: só visíveis (e permitidas) se o tópico for visível para o utilizador.
-- A subconsulta respeita a política de forum_topicos acima.
drop policy if exists "Respostas são públicas" on forum_respostas;
drop policy if exists "Respostas visíveis se o tópico for visível" on forum_respostas;
create policy "Respostas visíveis se o tópico for visível"
  on forum_respostas for select
  using (exists (select 1 from forum_topicos t where t.id = forum_respostas.topico_id));

drop policy if exists "Utilizador autenticado responde" on forum_respostas;
create policy "Utilizador autenticado responde"
  on forum_respostas for insert
  with check (
    auth.uid() = autor_id
    and exists (select 1 from forum_topicos t where t.id = forum_respostas.topico_id)
  );

-- ============================================================
-- MIGRAÇÃO: migration_forum_cooperativas.sql
-- ============================================================
-- Tópicos do fórum exclusivos de uma cooperativa.
-- Um tópico com cooperativa_id preenchido só é visto (e respondido) pelos
-- membros dessa cooperativa e pelo autor; sem cooperativa_id (nem comunidade_id)
-- continua público. Um tópico é de uma comunidade OU de uma cooperativa.
-- Correr no SQL Editor do Supabase, depois de migration_forum_comunidades.sql.

alter table forum_topicos
  add column if not exists cooperativa_id uuid references cooperativas(id) on delete cascade;

create index if not exists idx_forum_topicos_cooperativa on forum_topicos(cooperativa_id);

alter table forum_topicos drop constraint if exists forum_topicos_comunidade_ou_cooperativa;
alter table forum_topicos
  add constraint forum_topicos_comunidade_ou_cooperativa
  check (comunidade_id is null or cooperativa_id is null);

-- Sou membro (confirmado) desta cooperativa?
create or replace function public.utilizador_em_cooperativa(coop uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cooperativa_membros
    where user_id = auth.uid() and cooperativa_id = coop
  );
$$;

-- Ver tópicos: públicos, ou da minha comunidade, ou da minha cooperativa, ou meus.
drop policy if exists "Tópicos públicos ou da minha comunidade" on forum_topicos;
drop policy if exists "Tópicos públicos, da minha comunidade ou da minha cooperativa" on forum_topicos;
create policy "Tópicos públicos, da minha comunidade ou da minha cooperativa"
  on forum_topicos for select
  using (
    (comunidade_id is null and cooperativa_id is null)
    or auth.uid() = autor_id
    or (comunidade_id is not null and public.utilizador_em_alguma_comunidade(array[comunidade_id]))
    or (cooperativa_id is not null and public.utilizador_em_cooperativa(cooperativa_id))
  );

-- Criar tópicos: para uma comunidade ou cooperativa, só quem é membro.
drop policy if exists "Utilizador autenticado cria tópicos" on forum_topicos;
create policy "Utilizador autenticado cria tópicos"
  on forum_topicos for insert
  with check (
    auth.uid() = autor_id
    and (comunidade_id is null or public.utilizador_em_alguma_comunidade(array[comunidade_id]))
    and (cooperativa_id is null or public.utilizador_em_cooperativa(cooperativa_id))
  );

-- As políticas de forum_respostas (migration_forum_comunidades.sql) já dependem
-- da visibilidade do tópico, por isso cobrem também as cooperativas.

-- ============================================================
-- MIGRAÇÃO: migration_boletos_transferencia_segura.sql
-- ============================================================
-- ============================================================
-- Segurança das carteiras de boletos.
--
-- Problema: boletos_carteiras tinha "for update using (true)" e
-- "for insert with check (true)", e boletos_transacoes tinha
-- "for insert with check (true)", sem "to authenticated". Quem
-- tivesse a chave anon pública (que vai no bundle do browser)
-- podia alterar qualquer saldo, sem limite máximo. Além disso,
-- a transferência corria no browser em vários passos sem
-- transação (condições de corrida, saldos a meio).
--
-- Correção:
--   1. transferir_boletos(): transferência atómica no Postgres,
--      com auth.uid() como origem (nunca vem do cliente).
--   2. obter_saldo_atual(): aplica a depreciação diária e cria a
--      carteira própria, também no servidor.
--   3. Remove TODAS as políticas de insert/update/delete das duas
--      tabelas e retira esses privilégios a anon/authenticated.
--      O cliente só continua a poder LER (select).
--
-- A taxa de depreciação (1%/dia) e o saldo mínimo (-10) estão
-- repetidos aqui; manter em sincronia com lib/boletos.ts e com
-- a constraint saldo_minimo_check.
--
-- Executar no editor SQL do Supabase.
-- ============================================================


-- ------------------------------------------------------------
-- 1. Fechar a escrita direta
-- ------------------------------------------------------------

-- Remove qualquer política que não seja de leitura, seja qual for
-- o nome que tenha na base de dados em produção.
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('boletos_carteiras', 'boletos_transacoes')
      and cmd <> 'SELECT'
  loop
    execute format('drop policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

alter table boletos_carteiras enable row level security;
alter table boletos_transacoes enable row level security;

revoke insert, update, delete, truncate on boletos_carteiras from anon, authenticated;
revoke insert, update, delete, truncate on boletos_transacoes from anon, authenticated;


-- ------------------------------------------------------------
-- 2. Depreciação (uso interno — não exposta ao cliente)
-- ------------------------------------------------------------
-- Aplica a depreciação de 1%/dia (dias completos) a uma carteira,
-- criando-a se não existir, e devolve o saldo já depreciado.
-- Faz lock da linha, por isso deve ser chamada dentro de uma
-- transação (as funções públicas abaixo já o são).

create or replace function public._boletos_depreciar_carteira(p_user_id uuid)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_taxa constant numeric := 0.01;
  v_saldo numeric;
  v_atualizado_em timestamptz;
  v_dias integer;
  v_novo_saldo numeric;
  v_perdido numeric;
begin
  insert into boletos_carteiras (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  select saldo, atualizado_em
    into v_saldo, v_atualizado_em
    from boletos_carteiras
   where user_id = p_user_id
   for update;

  v_dias := floor(extract(epoch from (now() - v_atualizado_em)) / 86400)::integer;

  -- Só atualiza quando já passou pelo menos 1 dia completo.
  if v_dias < 1 then
    return v_saldo;
  end if;

  v_novo_saldo := v_saldo * power(1 - c_taxa, v_dias);
  v_perdido := v_saldo - v_novo_saldo;

  update boletos_carteiras
     set saldo = v_novo_saldo,
         atualizado_em = v_atualizado_em + make_interval(days => v_dias)
   where user_id = p_user_id;

  if v_perdido > 0.0001 then
    insert into boletos_transacoes (user_id, tipo, valor, descricao, saldo_antes)
    values (p_user_id, 'depreciacao', -v_perdido, 'Deterioração de ' || v_dias || ' dia(s)', v_saldo);
  end if;

  -- Devolve o valor tal como ficou guardado (numeric(10,4)).
  select saldo into v_novo_saldo from boletos_carteiras where user_id = p_user_id;
  return v_novo_saldo;
end;
$$;

revoke all on function public._boletos_depreciar_carteira(uuid) from public, anon, authenticated;


-- ------------------------------------------------------------
-- 3. Saldo atual da própria pessoa
-- ------------------------------------------------------------

create or replace function public.obter_saldo_atual()
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  return public._boletos_depreciar_carteira(auth.uid());
end;
$$;

revoke all on function public.obter_saldo_atual() from public, anon;
grant execute on function public.obter_saldo_atual() to authenticated;


-- ------------------------------------------------------------
-- 4. Transferência atómica
-- ------------------------------------------------------------
-- A origem é sempre auth.uid(): só se consegue pagar com o próprio
-- saldo. Tudo corre numa única transação; as duas carteiras ficam
-- bloqueadas (sempre pela mesma ordem, para evitar deadlocks), por
-- isso dois pagamentos simultâneos são executados um depois do outro
-- e o saldo mínimo é verificado sobre o saldo real.

create or replace function public.transferir_boletos(
  p_para uuid,
  p_valor numeric,
  p_troca_id uuid,
  p_descricao text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c_saldo_minimo constant numeric := -10;
  v_de uuid := auth.uid();
  v_saldo_origem numeric;
  v_saldo_destino numeric;
  v_novo_saldo_origem numeric;
begin
  if v_de is null then
    raise exception 'É preciso ter sessão iniciada.' using errcode = '28000';
  end if;

  if p_para is null or p_valor is null then
    raise exception 'Transferência inválida.' using errcode = '22023';
  end if;

  if p_para = v_de then
    raise exception 'Não é possível transferir boletos para a própria conta.' using errcode = '22023';
  end if;

  -- Também rejeita NaN/infinito e valores com mais casas do que a coluna guarda.
  if p_valor <= 0 or p_valor = 'NaN'::numeric or p_valor <> round(p_valor, 4) then
    raise exception 'O valor da transferência tem de ser positivo.' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_para) then
    raise exception 'O destinatário não existe.' using errcode = '22023';
  end if;

  -- Garante que as duas carteiras existem e bloqueia-as pela mesma ordem.
  insert into boletos_carteiras (user_id) values (v_de), (p_para)
  on conflict (user_id) do nothing;

  perform 1
     from boletos_carteiras
    where user_id in (v_de, p_para)
    order by user_id
      for update;

  -- Depreciação primeiro, para a transferência partir de saldos atualizados.
  v_saldo_origem := public._boletos_depreciar_carteira(v_de);
  v_saldo_destino := public._boletos_depreciar_carteira(p_para);

  v_novo_saldo_origem := v_saldo_origem - p_valor;

  if v_novo_saldo_origem < c_saldo_minimo then
    raise exception 'Esta transação deixaria o saldo em % boletos, abaixo do limite mínimo de %.',
      to_char(v_novo_saldo_origem, 'FM999999990.00'), c_saldo_minimo
      using errcode = 'check_violation';
  end if;

  -- ultimo_limiar_notificado volta a 0: esta transação conta como uso,
  -- por isso o aviso de desvalorização por falta de uso recomeça.
  update boletos_carteiras
     set saldo = saldo - p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = v_de;

  update boletos_carteiras
     set saldo = saldo + p_valor, atualizado_em = now(), ultimo_limiar_notificado = 0
   where user_id = p_para;

  insert into boletos_transacoes (user_id, troca_id, tipo, valor, descricao, saldo_antes)
  values
    (v_de,   p_troca_id, 'debito',  -p_valor, p_descricao, v_saldo_origem),
    (p_para, p_troca_id, 'credito',  p_valor, p_descricao, v_saldo_destino);
end;
$$;

revoke all on function public.transferir_boletos(uuid, numeric, uuid, text) from public, anon;
grant execute on function public.transferir_boletos(uuid, numeric, uuid, text) to authenticated;

-- ============================================================
-- MIGRAÇÃO: migration_proteger_notificacoes_e_limites.sql
-- ============================================================
-- ============================================================
-- SEGURANÇA: notificações e limite de pedidos.
--
-- 1) A política "Qualquer visitante pode criar notificações"
--    (with check (true)) deixava QUALQUER pessoa — mesmo sem conta,
--    só com a anon key pública — inserir notificações com texto e
--    link à escolha para qualquer utilizador (phishing dentro da
--    app), contornando as rotas /api. As notificações passam a ser
--    criadas só pelo servidor (service role, que ignora a RLS):
--    /api/notificar, /api/notificar-novidade e
--    /api/notificar-procura-sem-resultado.
--    Cada pessoa continua a ver, marcar como lidas e apagar as suas.
--
-- 2) Tabela e função para limitar o número de pedidos às rotas
--    abertas (por utilizador ou por IP). Só o servidor lhes acede.
--
-- Seguro de executar mais de uma vez. Executar no editor SQL do
-- Supabase ANTES de publicar o código novo.
-- ============================================================

drop policy if exists "Qualquer visitante pode criar notificações" on notificacoes;

create table if not exists public.limite_taxa_eventos (
  id bigint generated always as identity primary key,
  chave text not null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_limite_taxa_chave_criado on public.limite_taxa_eventos (chave, criado_em);

-- RLS ligada e sem políticas: nenhum pedido do browser lhe acede.
alter table public.limite_taxa_eventos enable row level security;
revoke all on public.limite_taxa_eventos from anon, authenticated;

-- Devolve false se a chave já fez p_max pedidos nos últimos p_janela_segundos
-- (máximo: 1 dia); caso contrário regista o pedido e devolve true.
create or replace function public.consumir_limite(p_chave text, p_max integer, p_janela_segundos integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer;
begin
  -- Serializa pedidos simultâneos da mesma chave.
  perform pg_advisory_xact_lock(hashtext(p_chave));

  select count(*) into v_total
  from public.limite_taxa_eventos
  where chave = p_chave
    and criado_em > now() - make_interval(secs => p_janela_segundos);

  if v_total >= p_max then
    return false;
  end if;

  insert into public.limite_taxa_eventos (chave) values (p_chave);

  -- Limpeza ocasional dos registos antigos.
  if random() < 0.02 then
    delete from public.limite_taxa_eventos where criado_em < now() - interval '2 days';
  end if;

  return true;
end;
$$;

revoke all on function public.consumir_limite(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consumir_limite(text, integer, integer) to service_role;

notify pgrst, 'reload schema';

-- ============================================================
-- MIGRAÇÃO: migration_stripe_eventos_processados.sql
-- ============================================================
-- Idempotência do webhook do Stripe: guarda os ids dos eventos já processados.
create table if not exists stripe_eventos_processados (
  id text primary key,
  recebido_em timestamptz not null default now()
);

-- Só o servidor (service role, que ignora RLS) lê/escreve esta tabela.
alter table stripe_eventos_processados enable row level security;

-- ============================================================
-- MIGRAÇÃO: migration_ultimo_uso_boletos.sql
-- ============================================================
-- Usada pelo cron de desvalorização (app/api/cron/verificar-desvalorizacao-boletos):
-- devolve, numa só consulta, a data do último uso (crédito ou débito) de cada utilizador.

create index if not exists idx_boletos_transacoes_uso
  on boletos_transacoes (user_id, criado_em desc)
  where tipo in ('credito', 'debito');

create or replace function ultimo_uso_boletos(ids uuid[])
returns table (user_id uuid, ultimo_uso timestamptz)
language sql
stable
as $$
  select t.user_id, max(t.criado_em) as ultimo_uso
  from boletos_transacoes t
  where t.user_id = any(ids)
    and t.tipo in ('credito', 'debito')
  group by t.user_id
$$;

-- Só o servidor (service role) a pode chamar.
revoke execute on function ultimo_uso_boletos(uuid[]) from public, anon, authenticated;
grant execute on function ultimo_uso_boletos(uuid[]) to service_role;

-- ============================================================
-- MIGRAÇÃO: migration_unificar_limite_saldo.sql
-- ============================================================
-- Unifica o limite mínimo de saldo em -10 boletos (= SALDO_MINIMO em lib/boletos.ts).
-- Até aqui coexistiam dois checks em boletos_carteiras: o inline do schema (-100)
-- e saldo_minimo_check (-10). Vale o mais restritivo (-10); ficam só um.

alter table boletos_carteiras drop constraint if exists boletos_carteiras_saldo_check;
alter table boletos_carteiras drop constraint if exists saldo_minimo_check;
alter table boletos_carteiras add constraint saldo_minimo_check check (saldo >= -10);

-- ============================================================
-- MIGRAÇÃO: migration_corrigir_fotos_publicacoes_rls.sql
-- ============================================================
-- Repõe as políticas do bucket "publicacoes-fotos" (fotos de serviços, itens da
-- Biblioteca de Coisas e materiais do Roteiro). Corrige o erro
-- "new row violates row-level security policy" ao enviar a foto.
-- Seguro de repetir. Correr no SQL Editor do Supabase DO PROJETO QUE DÁ O ERRO
-- (produção ou teste — são projetos diferentes).
--
-- Para ver primeiro o que existe hoje:
--   select policyname, cmd, roles, qual, with_check from pg_policies
--   where schemaname = 'storage' and tablename = 'objects';

insert into storage.buckets (id, name, public)
values ('publicacoes-fotos', 'publicacoes-fotos', true)
on conflict (id) do update set public = true;

-- Remove as políticas antigas que mencionam este bucket (seja qual for o nome),
-- incluindo eventuais restrições que entretanto tenham sido criadas.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') ilike '%publicacoes-fotos%' or coalesce(with_check, '') ilike '%publicacoes-fotos%')
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- Leitura pública (as fotos são mostradas a toda a gente).
create policy "Fotos de publicações são públicas para leitura"
  on storage.objects for select
  using (bucket_id = 'publicacoes-fotos');

-- Só quem tem sessão envia, e apenas para a sua própria pasta (<user_id>/ficheiro).
create policy "Utilizador autenticado envia fotos de publicações"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'publicacoes-fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================
-- MIGRAÇÃO: migration_avisos_produtos_restringir_update.sql
-- ============================================================
-- ============================================================
-- Fecha o UPDATE de avisos_produtos.
--
-- A política "Produtores podem marcar avisos como disponíveis" era
-- `for update using (true)`: qualquer pessoa (até sem sessão, com a chave
-- anon) podia alterar qualquer coluna de qualquer aviso — por exemplo
-- mudar o `user_id` ou o `termo`, ou marcar tudo como disponível.
--
-- Sem política de UPDATE, a RLS bloqueia todos os updates feitos pelo
-- browser. Marcar como disponível passa a fazer-se em
-- /api/marcar-produto-disponivel (servidor, service role), que confirma que
-- quem pede é um produtor aprovado e só altera os 3 campos esperados.
-- Os selects, inserts e deletes mantêm-se como estavam.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;

-- ============================================================
-- MIGRAÇÃO: migration_funcoes_search_path_e_convites.sql
-- ============================================================
-- ============================================================
-- Endurece funções SECURITY DEFINER:
--  1) fixa o search_path nas 7 funções que não o tinham, para que
--     um schema controlado por outra pessoa não possa interceptar
--     nomes não qualificados;
--  2) retira a execução de codigo_convite_valido e
--     obter_comunidade_por_codigo a anon (e a PUBLIC). Só são usadas
--     por quem tem sessão, por isso passam a ser chamáveis apenas
--     por "authenticated", e deixa de dar para tentar códigos de
--     convite sem sessão por RPC direta.
-- Usa ALTER FUNCTION: não toca nos corpos nem nas permissões das
-- restantes funções. Seguro de executar mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter function public.mesma_cooperativa_confirmada(uuid) set search_path = public, pg_temp;
alter function public.membro_de_comunidade(uuid) set search_path = public, pg_temp;
alter function public.utilizador_em_alguma_comunidade(uuid[]) set search_path = public, pg_temp;
alter function public.codigo_convite_valido(uuid, text) set search_path = public, pg_temp;
alter function public.obter_comunidade_por_codigo(text) set search_path = public, pg_temp;
alter function public.jeira_projeto_visivel(uuid, uuid) set search_path = public, pg_temp;
alter function public.jeira_projeto_visivel_por_id(uuid) set search_path = public, pg_temp;

-- As restantes funções acima são usadas em políticas de leitura que
-- também se aplicam a visitantes sem sessão, por isso mantêm as
-- permissões atuais.
revoke all on function public.codigo_convite_valido(uuid, text) from public, anon;
grant execute on function public.codigo_convite_valido(uuid, text) to authenticated;

revoke all on function public.obter_comunidade_por_codigo(text) from public, anon;
grant execute on function public.obter_comunidade_por_codigo(text) to authenticated;

notify pgrst, 'reload schema';

-- ###########################################
-- MIGRAÇÃO: migration_ajudadas_fotos.sql
-- ###########################################

alter table jeira_projetos
  add column if not exists fotos_urls text[] not null default '{}';

-- ###########################################
-- MIGRAÇÃO: migration_proteger_colunas_perfis.sql
-- ###########################################
-- Impede que os papéis do browser (authenticated/anon) definam ou alterem
-- eh_admin, cooperativa_* e user_id em "perfis". Fica no fim do ficheiro
-- porque cooperativa_id e cooperativa_coberto só existem depois das
-- secções anteriores. Idempotente.

create or replace function public.proteger_colunas_perfis()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Só restringe pedidos vindos diretamente do browser.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Um perfil criado pelo browser nasce sempre sem privilégios.
    new.eh_admin                  := false;
    new.cooperativa_nome          := null;
    new.cooperativa_confirmada    := false;
    new.cooperativa_confirmada_por := null;
    new.cooperativa_id            := null;
    new.cooperativa_coberto       := false;
    return new;
  end if;

  -- UPDATE: qualquer alteração a estas colunas é recusada.
  if new.eh_admin                   is distinct from old.eh_admin
  or new.cooperativa_nome           is distinct from old.cooperativa_nome
  or new.cooperativa_confirmada     is distinct from old.cooperativa_confirmada
  or new.cooperativa_confirmada_por is distinct from old.cooperativa_confirmada_por
  or new.cooperativa_id             is distinct from old.cooperativa_id
  or new.cooperativa_coberto        is distinct from old.cooperativa_coberto then
    raise exception 'Não tens permissão para alterar estes campos do perfil.'
      using errcode = '42501';
  end if;

  -- user_id é a chave que liga o perfil à conta: nunca muda.
  if new.user_id is distinct from old.user_id then
    raise exception 'Não tens permissão para alterar este campo do perfil.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_proteger_colunas_perfis on public.perfis;
create trigger trg_proteger_colunas_perfis
  before insert or update on public.perfis
  for each row execute function public.proteger_colunas_perfis();

-- ============================================================
-- MIGRAÇÃO: migration_fechar_politicas_abertas.sql
-- ============================================================
-- ============================================================
-- Fecha políticas abertas que ficaram de migrações antigas.
--
-- Idempotente: pode correr-se em qualquer altura e em qualquer ordem
-- relativamente às outras migrações (não depende de nenhuma delas).
--
--   1. boletos_carteiras: "with check (true)" no insert (criado por
--      migration_corrigir_criacao_carteiras.sql, antes da correção). Hoje o
--      REVOKE de migration_boletos_transferencia_segura.sql protege, mas a
--      política não devia existir: bastava um "grant insert" por engano.
--   2. avisos_produtos: "for update using (true)".
--   3. interessados_negocio: "for insert with check (true)", que permitia
--      inserir direto do browser sem passar pelo rate-limit da rota
--      /api/interessados-negocio (que já grava com a service role).
--
-- Também repete o REVOKE nas carteiras e transações, para o estado final
-- ficar certo mesmo que a migração de transferência segura tenha corrido
-- antes da que recriava a política.
-- Executar no editor SQL do Supabase.
-- ============================================================

drop policy if exists "Utilizador cria a própria carteira" on boletos_carteiras;
drop policy if exists "Carteiras podem ser criadas ao concluir uma transação" on boletos_carteiras;
revoke insert, update, delete, truncate on boletos_carteiras from anon, authenticated;
revoke insert, update, delete, truncate on boletos_transacoes from anon, authenticated;

drop policy if exists "Produtores podem marcar avisos como disponíveis" on avisos_produtos;

drop policy if exists "Qualquer pessoa pode inscrever-se na lista de negócio" on interessados_negocio;

-- ============================================================
-- MIGRAÇÃO: migration_conversas_preferencias.sql
-- ============================================================
-- ============================================================
-- Organização das conversas em /mensagens: favoritas, arquivadas,
-- "marcada como não lida" e "apagada só para mim".
--
-- Uma linha por pessoa e por conversa. A chave da conversa é
--   'direta:<id do outro utilizador>'
--   'cooperativa:<id da cooperativa>'
--   'comunidade:<id da comunidade>'
--
-- limpa_ate: instante em que a pessoa apagou a conversa para si. A lista e o
-- chat só mostram mensagens posteriores; uma mensagem nova faz a conversa
-- reaparecer. Não apaga nada à outra pessoa.
--
-- Cada pessoa só vê e altera as suas próprias linhas (RLS).
-- Idempotente. Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists public.conversas_preferencias (
  user_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  favorita boolean not null default false,
  arquivada boolean not null default false,
  nao_lida boolean not null default false,
  limpa_ate timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, chave),
  constraint conversas_preferencias_chave_check
    check (chave ~ '^(direta|cooperativa|comunidade):[0-9a-fA-F-]{36}$')
);

alter table public.conversas_preferencias enable row level security;

drop policy if exists "Utilizador vê as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador vê as suas preferências de conversas"
  on public.conversas_preferencias for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Utilizador cria as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador cria as suas preferências de conversas"
  on public.conversas_preferencias for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador altera as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador altera as suas preferências de conversas"
  on public.conversas_preferencias for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Utilizador apaga as suas preferências de conversas" on public.conversas_preferencias;
create policy "Utilizador apaga as suas preferências de conversas"
  on public.conversas_preferencias for delete
  to authenticated
  using (auth.uid() = user_id);

revoke all on public.conversas_preferencias from anon;


-- ============================================================
-- migration_storage_buckets_e_politicas.sql
-- ============================================================
-- ============================================================
-- Storage: buckets reproduzíveis, limites no servidor e políticas por pasta.
--
-- Antes desta migração:
--   * "avatares" e "produtos-fotos" só existiam no painel (não estavam em
--     nenhuma migração, por isso um projeto novo ficava sem eles);
--   * "forum-anexos" aceitava uploads para qualquer pasta (e a política antiga
--     fazia "drop policy ... on storage", que não apaga nada);
--   * nenhum bucket tinha limite de tamanho nem de tipo MIME.
--
-- O que faz (seguro de repetir):
--   1. cria/atualiza os 4 buckets (públicos para leitura) com limite de
--      tamanho e tipos MIME permitidos;
--   2. apaga as políticas antigas que mencionam estes buckets (seja qual for o
--      nome) e cria as novas: leitura pública; enviar e apagar só na pasta a que
--      se tem direito.
--
-- Correr no SQL Editor de CADA projeto (produção e teste são projetos diferentes).
-- Para ver primeiro o que existe hoje:
--   select policyname, cmd, roles, qual, with_check from pg_policies
--   where schemaname = 'storage' and tablename = 'objects';
-- Ficheiros que já lá estão não são tocados (os limites só valem para novos uploads).
-- ============================================================

-- 1) Buckets ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  -- Fotos de perfil, logos de cooperativas/comunidades (recortadas no browser, ~100 KB;
  -- o administrador pode enviar um logo sem recortar).
  ('avatares', 'avatares', true, 5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  -- Fotos de serviços, Biblioteca de Coisas, Roteiro e artigos de segunda mão
  -- (vêm da câmara, sem redimensionar).
  ('publicacoes-fotos', 'publicacoes-fotos', true, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('produtos-fotos', 'produtos-fotos', true, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  -- Anexo do fórum e das mensagens: imagem ou documento pequeno (a app limita a 5 MB).
  ('forum-anexos', 'forum-anexos', true, 5242880,
    array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/pdf', 'text/plain', 'text/csv',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.oasis.opendocument.text',
      'application/vnd.oasis.opendocument.spreadsheet'
    ])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Quem pode mexer em cada pasta de "avatares" ---------------------------
-- Caminhos usados pela app:
--   <user_id>/...                         foto de perfil
--   cooperativas/registos/<user_id>/...   logo de um pedido de registo de cooperativa
--   cooperativas/<cooperativa_id>/...     logo (administrador da cooperativa ou da app)
--   comunidades/<comunidade_id>/...       foto (administrador da comunidade ou da app)
-- Função em vez de expressão inline para o cast para uuid nunca rebentar com
-- segmentos como "registos".
create or replace function public.pode_gerir_ficheiro_avatar(p_nome text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, storage
as $$
declare
  partes text[] := storage.foldername(p_nome);
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null or partes is null or array_length(partes, 1) is null then
    return false;
  end if;

  if partes[1] = auth.uid()::text then
    return true;
  end if;

  if public.eh_admin_da_app() then
    return true;
  end if;

  if partes[1] = 'cooperativas' then
    if partes[2] = 'registos' then
      return partes[3] = auth.uid()::text;
    end if;
    if partes[2] ~* uuid_re then
      return public.admin_de_cooperativa(partes[2]::uuid);
    end if;
  elsif partes[1] = 'comunidades' and partes[2] ~* uuid_re then
    return public.admin_de_comunidade(partes[2]::uuid);
  end if;

  return false;
end;
$$;

revoke all on function public.pode_gerir_ficheiro_avatar(text) from public;
grant execute on function public.pode_gerir_ficheiro_avatar(text) to authenticated;

-- 3) Políticas -----------------------------------------------------------
-- Remove as antigas que mencionam estes buckets (qualquer nome).
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (
        coalesce(qual, '') ~ '(avatares|publicacoes-fotos|produtos-fotos|forum-anexos)'
        or coalesce(with_check, '') ~ '(avatares|publicacoes-fotos|produtos-fotos|forum-anexos)'
      )
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- Leitura pública (as imagens são mostradas a toda a gente).
create policy "Ficheiros da app são públicos para leitura"
  on storage.objects for select
  using (bucket_id in ('avatares', 'publicacoes-fotos', 'produtos-fotos', 'forum-anexos'));

-- avatares
create policy "avatares: enviar para a pasta a que tem direito"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and public.pode_gerir_ficheiro_avatar(name));

create policy "avatares: apagar na pasta a que tem direito"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and public.pode_gerir_ficheiro_avatar(name));

-- publicacoes-fotos e forum-anexos: pasta = id de quem envia
create policy "publicacoes-fotos: enviar para a própria pasta"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'publicacoes-fotos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "publicacoes-fotos: apagar da própria pasta"
  on storage.objects for delete to authenticated
  using (bucket_id = 'publicacoes-fotos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "forum-anexos: enviar para a própria pasta"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'forum-anexos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "forum-anexos: apagar da própria pasta"
  on storage.objects for delete to authenticated
  using (bucket_id = 'forum-anexos' and (storage.foldername(name))[1] = auth.uid()::text);

-- produtos-fotos: a pasta é o id da linha em "produtores" (não o do utilizador)
create policy "produtos-fotos: enviar para a pasta do próprio produtor"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'produtos-fotos'
    and exists (
      select 1 from public.produtores pr
      where pr.id::text = (storage.foldername(name))[1] and pr.user_id = auth.uid()
    )
  );

create policy "produtos-fotos: apagar da pasta do próprio produtor"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'produtos-fotos'
    and exists (
      select 1 from public.produtores pr
      where pr.id::text = (storage.foldername(name))[1] and pr.user_id = auth.uid()
    )
  );

-- ============================================================
-- MIGRAÇÃO: migration_validar_site_cooperativa.sql
-- ------------------------------------------------------------
-- cooperativas.site era guardado tal como escrito e usado em href: um
-- "www.x.pt" virava ligação relativa (partida). A app passa a gravar sempre
-- com esquema (lib/urlSite.ts) e a base de dados garante o formato.
--
--   1. Acrescenta "https://" aos sites antigos que não têm esquema.
--   2. O que, mesmo assim, não tem forma de site (espaços, sem domínio,
--      credenciais, outro esquema, > 300 caracteres) é LISTADO com um aviso
--      (RAISE NOTICE, visível no editor SQL) e posto a NULL, senão o CHECK
--      não podia ser criado.
--   3. CHECK: null, ou http(s)://anfitrião.domínio[/...] sem espaços nem
--      credenciais, com no máximo 300 caracteres. É o mesmo formato de
--      lib/urlSite.ts.
--
-- Seguro para correr mais do que uma vez.
-- ============================================================

-- 1) Esquema em falta (também "//www.x.pt")
update public.cooperativas
set site = 'https://' || regexp_replace(btrim(site), '^//', '')
where site is not null
  and btrim(site) <> ''
  and btrim(site) !~* '^[a-z][a-z0-9+.-]*://'
  and btrim(site) !~* '^(javascript|data|vbscript|file|mailto|tel|blob):';

-- Espaços nas pontas e valores vazios
update public.cooperativas set site = nullif(btrim(site), '') where site is not null and site is distinct from nullif(btrim(site), '');

-- 2) O que ainda não serve: avisa e limpa
do $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id, nome, site from public.cooperativas
    where site is not null
      and not (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300)
  loop
    raise notice 'Site inválido removido: % (%) -> %', r.nome, r.id, r.site;
    n := n + 1;
  end loop;

  if n > 0 then
    update public.cooperativas
    set site = null
    where site is not null
      and not (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300);
  end if;
  raise notice 'Sites inválidos postos a NULL: %', n;
end;
$$;

-- 3) CHECK
alter table public.cooperativas drop constraint if exists cooperativas_site_formato_chk;
alter table public.cooperativas
  add constraint cooperativas_site_formato_chk
  check (
    site is null
    or (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300)
  );
