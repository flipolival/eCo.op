-- ============================================================
-- Endurece funções SECURITY DEFINER:
--  1) fixa o search_path nas 7 funções que não o tinham, para que
--     um schema controlado por outra pessoa não possa interceptar
--     nomes não qualificados;
--  2) retira a execução de codigo_convite_valido e
--     obter_comunidade_por_codigo a anon (e a PUBLIC). Só são usadas
--     por quem tem sessão, por isso passam a ser chamáveis apenas
--     por "authenticated", e deixa de dar para tentar códigos de
--     convite sem sessão por RPC direta.
-- Usa ALTER FUNCTION: não toca nos corpos nem nas permissões das
-- restantes funções. Seguro de executar mais do que uma vez.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter function public.mesma_cooperativa_confirmada(uuid) set search_path = public, pg_temp;
alter function public.membro_de_comunidade(uuid) set search_path = public, pg_temp;
alter function public.utilizador_em_alguma_comunidade(uuid[]) set search_path = public, pg_temp;
alter function public.codigo_convite_valido(uuid, text) set search_path = public, pg_temp;
alter function public.obter_comunidade_por_codigo(text) set search_path = public, pg_temp;
alter function public.jeira_projeto_visivel(uuid, uuid) set search_path = public, pg_temp;
alter function public.jeira_projeto_visivel_por_id(uuid) set search_path = public, pg_temp;

-- As restantes funções acima são usadas em políticas de leitura que
-- também se aplicam a visitantes sem sessão, por isso mantêm as
-- permissões atuais.
revoke all on function public.codigo_convite_valido(uuid, text) from public, anon;
grant execute on function public.codigo_convite_valido(uuid, text) to authenticated;

revoke all on function public.obter_comunidade_por_codigo(text) from public, anon;
grant execute on function public.obter_comunidade_por_codigo(text) to authenticated;

notify pgrst, 'reload schema';
