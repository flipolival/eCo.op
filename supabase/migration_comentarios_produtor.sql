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
