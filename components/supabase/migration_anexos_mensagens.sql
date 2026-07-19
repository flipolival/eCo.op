-- ============================================================
-- Permite anexar um ficheiro (até 5MB, imagem ou outro) às
-- mensagens diretas, tal como já acontece no fórum. As imagens
-- coladas/arrastadas diretamente no corpo da mensagem já
-- funcionam via a sintaxe ![imagem](url) dentro de 'conteudo',
-- reaproveitando o mesmo bucket 'forum-anexos'.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table mensagens add column if not exists anexo_url text;
alter table mensagens add column if not exists anexo_nome text;
alter table mensagens add column if not exists anexo_tipo text;
