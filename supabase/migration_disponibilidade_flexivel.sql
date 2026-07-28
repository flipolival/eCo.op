-- ============================================================
-- Permite marcar um serviço do Banco de Serviços como tendo
-- disponibilidade "flexível" (a combinar diretamente com quem
-- pede), em vez de ter de indicar um número fixo de horas/minutos
-- por semana e um horário semanal.
-- ============================================================

alter table boletos_servicos add column if not exists disponibilidade_flexivel boolean not null default false;
