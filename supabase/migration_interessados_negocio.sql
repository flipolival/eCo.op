-- ============================================================
-- Lista de interessados na modalidade de "Negócio" (encomendas
-- diretas e recorrentes entre negócios como restaurantes, bares,
-- cantinas, etc. e produtores, sem intermediários) — funcionalidade
-- ainda em construção. Guarda só o email de quem se quer inscrever
-- para ser avisado quando estiver disponível.
-- Executar no editor SQL do Supabase.
-- ============================================================

create table if not exists interessados_negocio (
  id uuid primary key default uuid_generate_v4(),
  email text not null unique,
  criado_em timestamptz default now()
);

alter table interessados_negocio enable row level security;

-- Sem políticas: a RLS bloqueia tudo o que venha do browser (anon/authenticated).
-- A inscrição faz-se em /api/interessados-negocio (service role), que limita
-- por IP e com um teto global por hora; e a lista só é consultável no backend
-- para gerar a mailing list. Antes existia aqui um "for insert with check
-- (true)", que deixava inserir direto do browser e contornar esse limite.
drop policy if exists "Qualquer pessoa pode inscrever-se na lista de negócio" on interessados_negocio;
