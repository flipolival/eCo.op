-- ============================================================
-- MIGRAÇÃO: migration_proteger_colunas_perfis.sql
-- ------------------------------------------------------------
-- CORRIGE UMA FALHA CRÍTICA: as políticas de INSERT/UPDATE em "perfis"
-- só exigem auth.uid() = user_id, sem limitar colunas. Qualquer pessoa
-- com sessão podia correr, no browser:
--   supabase.from('perfis').update({ eh_admin: true })
-- e tornar-se administradora, ou marcar-se como membro confirmado de uma
-- cooperativa / com mensalidade coberta. O INSERT tinha o mesmo problema
-- (apagar o próprio perfil e voltá-lo a criar).
--
-- Solução: trigger BEFORE INSERT OR UPDATE que impede os papéis do
-- browser ("authenticated" e "anon") de definirem ou alterarem as colunas
-- privilegiadas. Continuam a poder escrever tudo o resto (nome, foto,
-- localidade, região, telefone, website, tipo).
--
-- Não afeta:
--   * o service role (rotas /api, que ignoram a RLS);
--   * funções SECURITY DEFINER (handle_new_user, sincronizar_cooperativa_principal,
--     atualizar_perfil_cooperativa, fundir_cooperativas...), que correm com
--     o papel do dono da função (current_user <> authenticated);
--   * o SQL Editor do Supabase (papel postgres).
--
-- Idempotente: pode ser corrida mais do que uma vez.
-- ============================================================

create or replace function public.proteger_colunas_perfis()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Só restringe pedidos vindos diretamente do browser.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Um perfil criado pelo browser nasce sempre sem privilégios.
    new.eh_admin                  := false;
    new.cooperativa_nome          := null;
    new.cooperativa_confirmada    := false;
    new.cooperativa_confirmada_por := null;
    new.cooperativa_id            := null;
    new.cooperativa_coberto       := false;
    return new;
  end if;

  -- UPDATE: qualquer alteração a estas colunas é recusada.
  if new.eh_admin                   is distinct from old.eh_admin
  or new.cooperativa_nome           is distinct from old.cooperativa_nome
  or new.cooperativa_confirmada     is distinct from old.cooperativa_confirmada
  or new.cooperativa_confirmada_por is distinct from old.cooperativa_confirmada_por
  or new.cooperativa_id             is distinct from old.cooperativa_id
  or new.cooperativa_coberto        is distinct from old.cooperativa_coberto then
    raise exception 'Não tens permissão para alterar estes campos do perfil.'
      using errcode = '42501';
  end if;

  -- user_id é a chave que liga o perfil à conta: nunca muda.
  if new.user_id is distinct from old.user_id then
    raise exception 'Não tens permissão para alterar este campo do perfil.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_proteger_colunas_perfis on public.perfis;
create trigger trg_proteger_colunas_perfis
  before insert or update on public.perfis
  for each row execute function public.proteger_colunas_perfis();

-- ------------------------------------------------------------
-- VERIFICAÇÃO (correr à parte, no SQL Editor, depois de aplicar):
--
--   select tgname, tgenabled from pg_trigger
--   where tgrelid = 'public.perfis'::regclass and not tgisinternal;
--
-- Teste manual: com a sessão de um utilizador normal no browser,
--   await supabase.from('perfis').update({ eh_admin: true }).eq('user_id', '<o-teu-id>')
-- tem de devolver o erro 42501.
--
-- AUDITORIA (admins atuais — confirma que só aparecem pessoas que deviam):
--
--   select user_id, nome_exibicao from public.perfis where eh_admin = true;
--   select user_id, nome_exibicao, cooperativa_nome from public.perfis
--   where cooperativa_confirmada = true or cooperativa_coberto = true;
-- ------------------------------------------------------------
