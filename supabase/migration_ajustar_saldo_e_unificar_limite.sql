-- Opção A: sobe a -10 as carteiras abaixo do limite (regista o ajuste no
-- histórico) e só depois unifica o limite mínimo em -10 boletos.
-- Tudo numa só transação: se algo falhar, nada fica alterado.
-- Usa-se em vez de migration_unificar_limite_saldo.sql, não além dela.
--
-- ATENÇÃO: isto perdoa dívida (cria boletos do nada). Só correr se for essa a decisão.

begin;

-- 1) Registar o ajuste no histórico (valor = o que falta para chegar a -10).
insert into boletos_transacoes (user_id, tipo, valor, descricao, saldo_antes)
select user_id, 'ajuste', -10 - saldo,
       'Ajuste ao novo limite mínimo de -10 boletos', saldo
from boletos_carteiras
where saldo < -10;

-- 2) Subir essas carteiras a -10.
update boletos_carteiras
set saldo = -10, atualizado_em = now()
where saldo < -10;

-- 3) Unificar o limite (apaga o check antigo de -100 e cria o de -10).
alter table boletos_carteiras drop constraint if exists boletos_carteiras_saldo_check;
alter table boletos_carteiras drop constraint if exists saldo_minimo_check;
alter table boletos_carteiras add constraint saldo_minimo_check check (saldo >= -10);

commit;
