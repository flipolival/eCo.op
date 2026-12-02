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
