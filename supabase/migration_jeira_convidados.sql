-- ============================================================
-- Permite participar numa Ajudada sem ter conta na eCo.op, através
-- do link de convite: quem participa como convidado fornece nome e
-- email em vez de iniciar sessão. Só se aplica a ajudadas públicas
-- (sem comunidade associada) — as de uma comunidade continuam a
-- exigir sessão iniciada, para manter a restrição de privacidade.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table jeira_candidaturas alter column user_id drop not null;
alter table jeira_candidaturas add column if not exists nome_convidado text;
alter table jeira_candidaturas add column if not exists email_convidado text;

alter table jeira_candidaturas drop constraint if exists jeira_candidaturas_dono_unico;
alter table jeira_candidaturas add constraint jeira_candidaturas_dono_unico check (
  (user_id is not null and nome_convidado is null and email_convidado is null) or
  (user_id is null and nome_convidado is not null and email_convidado is not null)
);

-- A restrição de unicidade (projeto_id, user_id) só faz sentido para
-- candidaturas com conta; convertida para índice parcial, para não
-- impedir vários convidados sem conta no mesmo projeto.
alter table jeira_candidaturas drop constraint if exists jeira_candidaturas_projeto_id_user_id_key;
create unique index if not exists idx_jeira_candidaturas_unico_utilizador
  on jeira_candidaturas(projeto_id, user_id) where user_id is not null;

drop policy if exists "Utilizador candidata-se a um projeto visível" on jeira_candidaturas;
create policy "Utilizador candidata-se a um projeto visível"
  on jeira_candidaturas for insert
  with check (
    (auth.uid() = user_id and public.jeira_projeto_visivel_por_id(projeto_id))
    or (
      user_id is null
      and nome_convidado is not null
      and email_convidado is not null
      and exists (
        select 1 from jeira_projetos p
        where p.id = projeto_id and p.comunidade_id is null
      )
    )
  );
