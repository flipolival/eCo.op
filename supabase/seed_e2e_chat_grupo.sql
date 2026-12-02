-- ============================================================
-- Dados de teste para e2e/chat-grupo.spec.ts
--
-- Cria uma cooperativa e uma comunidade de teste, com ids fixos, e põe lá
-- as DUAS contas de teste (membro A e membro B) como membros:
--   cooperativa: 00000000-0000-4000-8000-0000000000c1  ("Cooperativa E2E")
--   comunidade:  00000000-0000-4000-8000-0000000000c2  ("Comunidade E2E")
--
-- Antes de executar, edita os dois emails abaixo: têm de ser as contas
-- E2E_MEMBRO_A_EMAIL e E2E_MEMBRO_B_EMAIL (já registadas, com perfil).
--
-- Executar no editor SQL do Supabase do projeto de TESTE (nunca no de
-- produção). É idempotente: pode correr-se mais do que uma vez.
-- Requer também as migrações dos chats de grupo com anexos
-- (migration_anexos_mensagens_grupo.sql).
-- ============================================================

do $$
declare
  email_a text := 'EDITA-AQUI-O-EMAIL-DO-MEMBRO-A@exemplo.com';
  email_b text := 'EDITA-AQUI-O-EMAIL-DO-MEMBRO-B@exemplo.com';
  id_a uuid;
  id_b uuid;
  id_coop constant uuid := '00000000-0000-4000-8000-0000000000c1';
  id_comunidade constant uuid := '00000000-0000-4000-8000-0000000000c2';
begin
  select id into id_a from auth.users where email = email_a;
  select id into id_b from auth.users where email = email_b;
  if id_a is null or id_b is null then
    raise exception 'Não encontrei as duas contas. Confirma os emails no início deste script.';
  end if;

  -- Cooperativa de teste (ativa, para não depender do período de teste)
  insert into cooperativas (id, nome, estado)
  values (id_coop, 'Cooperativa E2E', 'ativa')
  on conflict (id) do update set estado = 'ativa';

  insert into cooperativa_membros (user_id, cooperativa_id)
  select u, id_coop from unnest(array[id_a, id_b]) as u
  on conflict do nothing;

  -- Comunidade de teste
  insert into comunidades (id, nome, criado_por, codigo_convite)
  values (id_comunidade, 'Comunidade E2E', id_a, 'E2ECHAT1')
  on conflict (id) do nothing;

  insert into comunidade_membros (comunidade_id, user_id)
  select id_comunidade, u from unnest(array[id_a, id_b]) as u
  on conflict do nothing;
end $$;
