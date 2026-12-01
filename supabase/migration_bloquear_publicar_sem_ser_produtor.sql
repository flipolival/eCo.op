-- ============================================================
-- MIGRAÇÃO: migration_bloquear_publicar_sem_ser_produtor.sql
-- ------------------------------------------------------------
-- CORRIGE UMA FALHA: "deixar de ser produtor para fugir à mensalidade".
--
-- perfis.tipo pode ser mudado pelo próprio utilizador no browser.
-- mensalidade_ok() devolve true para 'consumidor', por isso um produtor
-- com o teste expirado mudava o tipo para 'consumidor', publicava
-- produtos (a linha em "produtores" continuava lá) e voltava a produtor.
--
-- Decisão: quem NÃO é produtor/negócio neste momento não pode publicar
-- como produtor (produtos com produtor_id). Quem é, continua sujeito a
-- mensalidade_ok(). Como a linha em "mensalidades" nunca é apagada nem
-- reiniciada (trigger com "on conflict do nothing"), voltar a produtor
-- não devolve um novo período de teste.
--
-- Não afeta:
--   * artigos em segunda mão (produtos.user_id), que qualquer utilizador
--     pode publicar — política própria, inalterada;
--   * leitura de produtos já publicados;
--   * consumidores nem a política de encomendas (ver nota no fim).
-- Idempotente. Executar no editor SQL do Supabase.
-- ============================================================

create or replace function public.pode_publicar_como_produtor(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from perfis
    where user_id = p_user_id and tipo in ('produtor', 'negocio')
  ) and public.mensalidade_ok(p_user_id);
$$;

drop policy if exists "Produtor gere os seus produtos" on produtos;
create policy "Produtor gere os seus produtos"
  on produtos for all
  using (
    produtor_id in (select id from produtores where user_id = auth.uid())
  )
  with check (
    produtor_id in (select id from produtores where user_id = auth.uid())
    and public.pode_publicar_como_produtor(auth.uid())
  );

-- ------------------------------------------------------------
-- VERIFICAÇÃO (com a sessão de um produtor de teste expirado):
--   1. update perfis set tipo = 'consumidor' ...  (permitido)
--   2. insert em produtos com o seu produtor_id   -> tem de falhar (42501)
--   3. update perfis set tipo = 'produtor' ...
--   4. insert em produtos                          -> continua a falhar
--
-- NOTA: a política "Utilizador autenticado faz encomendas" usa
-- mensalidade_ok() e tem a mesma fuga para um NEGÓCIO com o teste
-- expirado (muda para consumidor e encomenda). Não foi alterada aqui
-- porque exige decidir se um ex-negócio em atraso pode comprar.
-- ------------------------------------------------------------
