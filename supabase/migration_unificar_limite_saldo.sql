-- Unifica o limite mínimo de saldo em -10 boletos (= SALDO_MINIMO em lib/boletos.ts).
-- Até aqui coexistiam dois checks em boletos_carteiras: o inline do schema (-100)
-- e saldo_minimo_check (-10). Vale o mais restritivo (-10); ficam só um.

alter table boletos_carteiras drop constraint if exists boletos_carteiras_saldo_check;
alter table boletos_carteiras drop constraint if exists saldo_minimo_check;
alter table boletos_carteiras add constraint saldo_minimo_check check (saldo >= -10);
