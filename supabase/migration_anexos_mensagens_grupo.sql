-- ============================================================
-- Permite anexar um ficheiro (até 5MB, imagem ou outro) às
-- mensagens de grupo da cooperativa e da comunidade, tal como
-- já acontece nas mensagens diretas e no fórum. Reaproveita o
-- bucket 'forum-anexos'. Idempotente: pode ser executada várias vezes.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table mensagens_cooperativa add column if not exists anexo_url text;
alter table mensagens_cooperativa add column if not exists anexo_nome text;
alter table mensagens_cooperativa add column if not exists anexo_tipo text;

alter table mensagens_comunidade add column if not exists anexo_url text;
alter table mensagens_comunidade add column if not exists anexo_nome text;
alter table mensagens_comunidade add column if not exists anexo_tipo text;
