-- ============================================================
-- Corrige o erro "Could not find the 'atualizado_em' column of
-- 'boletos_servicos' in the schema cache".
--
-- A tabela 'boletos_servicos' já deveria ter a coluna 'atualizado_em'
-- desde o schema base, mas em algumas bases de dados existentes essa
-- coluna nunca chegou a ser criada (schema.sql apenas descreve uma
-- instalação nova, não é reaplicado). Este script é seguro de correr
-- mesmo que a coluna já exista.
-- ============================================================

alter table boletos_servicos
  add column if not exists atualizado_em timestamptz default now();

-- Preenche o valor para registos existentes que fiquem com NULL
update boletos_servicos
set atualizado_em = criado_em
where atualizado_em is null;

-- Força o PostgREST (Supabase) a recarregar a cache do esquema, para
-- que a nova coluna fique imediatamente visível à API.
notify pgrst, 'reload schema';
