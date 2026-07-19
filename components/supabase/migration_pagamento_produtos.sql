-- ============================================================
-- Substitui o antigo "meio de troca" (escolha única: dinheiro OU
-- boletos OU oferta) por duas opções independentes que podem
-- coexistir — aceitar dinheiro e/ou aceitar boletos — mais uma
-- opção separada de doação, que quando ativa exclui as outras
-- duas. A conversão é fixa: 1 € = 1 boleto (por isso não há um
-- preço em boletos separado — usa-se sempre o mesmo "preco").
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos add column if not exists aceita_dinheiro boolean not null default true;
alter table produtos add column if not exists aceita_boletos boolean not null default false;
alter table produtos add column if not exists eh_doacao boolean not null default false;

-- Migra os produtos já existentes a partir do campo antigo 'meio_troca'
update produtos set
  aceita_dinheiro = (meio_troca = 'dinheiro'),
  aceita_boletos = (meio_troca = 'boletos'),
  eh_doacao = (meio_troca = 'oferta')
where meio_troca is not null;

-- O comprador escolhe, ao fazer a encomenda, se paga em dinheiro ou em
-- boletos (quando o produto aceita ambos). 'doacao' para produtos grátis.
alter table encomendas add column if not exists metodo_pagamento text check (metodo_pagamento in ('dinheiro', 'boletos', 'doacao'));
