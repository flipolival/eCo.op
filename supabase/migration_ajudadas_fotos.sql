-- ============================================================
-- Fotos nas ajudadas.
-- Acrescenta a lista de fotos (URLs do bucket publicacoes-fotos) a cada ajudada.
-- Seguro de repetir. Corre no SQL Editor do Supabase (produção) ANTES ou
-- logo a seguir ao deploy: sem fotos, a app continua a funcionar sem esta coluna.
-- ============================================================

alter table jeira_projetos
  add column if not exists fotos_urls text[] not null default '{}';
