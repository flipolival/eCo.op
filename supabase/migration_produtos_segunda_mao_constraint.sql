-- ============================================================
-- Garante, ao nível da base de dados, que um artigo publicado
-- diretamente por um utilizador (user_id preenchido) fica sempre
-- marcado como segunda_mao, e que um produto/serviço publicado por
-- um produtor (produtor_id preenchido) nunca fica marcado como
-- segunda_mao.
--
-- Antes desta migração, "segunda_mao" só era definido corretamente
-- pelo código do formulário — nada impedia gravar o valor errado
-- diretamente na base de dados (ex: um consumidor publicar um
-- artigo com segunda_mao = false).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos drop constraint if exists produtos_segunda_mao_consistente;
alter table produtos add constraint produtos_segunda_mao_consistente check (
  (user_id is not null and segunda_mao = true) or
  (produtor_id is not null and segunda_mao = false)
);
