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
