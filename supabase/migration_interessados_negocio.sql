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

-- Qualquer pessoa (mesmo sem sessão) pode deixar o email — é um
-- formulário público na página "Em construção". Não permitimos select
-- público: só é consultável a partir do backend (service role) para
-- gerar a mailing list.
drop policy if exists "Qualquer pessoa pode inscrever-se na lista de negócio" on interessados_negocio;
create policy "Qualquer pessoa pode inscrever-se na lista de negócio"
  on interessados_negocio for insert
  with check (true);
