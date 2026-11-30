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
