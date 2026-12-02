-- ============================================================
-- Liga o Supabase Realtime às tabelas de mensagens, para os chats
-- (diretos, cooperativa e comunidade) mostrarem as mensagens novas
-- na hora, sem recarregar a página. O Realtime respeita a RLS: cada
-- pessoa só recebe as linhas que as políticas de leitura lhe permitem.
-- Idempotente: pode ser executada várias vezes.
-- Executar no editor SQL do Supabase.
-- (Sem esta migração os chats continuam a funcionar: atualizam de 20
-- em 20 segundos em vez de na hora.)
-- ============================================================

do $$
declare
  t text;
begin
  foreach t in array array['mensagens', 'mensagens_cooperativa', 'mensagens_comunidade'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
