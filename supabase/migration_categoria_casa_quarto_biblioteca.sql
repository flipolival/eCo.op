-- ============================================================
-- Nova categoria "Casa / quarto" na Biblioteca de Coisas, para
-- troca de quartos/alojamento entre membros da comunidade. Além
-- dos campos já existentes (título, descrição, fotos), acrescenta
-- campos próprios para esta categoria: localidade, capacidade e o
-- período de disponibilidade definido por quem publica (distinto
-- das datas do pedido de empréstimo, que já existiam).
-- Executar no editor SQL do Supabase.
-- ============================================================

insert into categorias_biblioteca (valor, nome) values
  ('casa-quarto', 'Casa / quarto')
on conflict (valor) do nothing;

alter table biblioteca_itens add column if not exists localidade text;
alter table biblioteca_itens add column if not exists capacidade_pessoas integer;
alter table biblioteca_itens add column if not exists disponivel_de date;
alter table biblioteca_itens add column if not exists disponivel_ate date;
