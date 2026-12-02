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

drop policy if exists "Anexos do fórum são públicos para leitura" on storage.objects;
create policy "Anexos do fórum são públicos para leitura"
  on storage.objects for select
  using (bucket_id = 'forum-anexos');

drop policy if exists "Utilizador autenticado envia anexos do fórum" on storage.objects;
create policy "Utilizador autenticado envia anexos do fórum"
  on storage.objects for insert
  with check (bucket_id = 'forum-anexos' and (storage.foldername(name))[1] = auth.uid()::text);
