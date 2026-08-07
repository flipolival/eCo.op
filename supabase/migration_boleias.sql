-- ============================================================
-- Nova categoria "Boleias" (partilha de viagens) no Banco de
-- Serviços — reaproveita o módulo já existente, só acrescenta a
-- categoria e um punhado de campos opcionais, próprios de uma
-- boleia, que só aparecem no formulário quando essa categoria é
-- escolhida.
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias_servicos (valor, nome) values ('boleias', 'Boleias')
on conflict (valor) do nothing;

alter table boletos_servicos add column if not exists origem text;
alter table boletos_servicos add column if not exists destino text;
alter table boletos_servicos add column if not exists data_viagem date;
alter table boletos_servicos add column if not exists hora_partida time;
alter table boletos_servicos add column if not exists lugares_disponiveis integer;
alter table boletos_servicos add column if not exists custo_a_dividir numeric(10,2);
