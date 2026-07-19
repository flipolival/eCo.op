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
