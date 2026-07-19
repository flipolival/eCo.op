-- ============================================================
-- Permite adicionar uma imagem ao publicar um serviço, um item da
-- Biblioteca de Coisas, ou um material no Roteiro de Materiais.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists foto_url text;
alter table biblioteca_itens add column if not exists foto_url text;
alter table materiais_circulares add column if not exists foto_url text;
