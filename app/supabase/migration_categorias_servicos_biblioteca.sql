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

create policy "Categorias de serviços são públicas para leitura"
  on categorias_servicos for select using (true);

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

create policy "Categorias da biblioteca são públicas para leitura"
  on categorias_biblioteca for select using (true);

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
