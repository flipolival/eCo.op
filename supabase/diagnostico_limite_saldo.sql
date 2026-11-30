-- Só leitura: não altera nada. Corre no SQL Editor e mostra-me os dois resultados.

-- 1) Que restrições de verificação existem hoje em boletos_carteiras?
select conname, pg_get_constraintdef(oid) as definicao
from pg_constraint
where conrelid = 'boletos_carteiras'::regclass and contype = 'c';

-- 2) Que carteiras estão abaixo de -10?
select user_id, saldo, atualizado_em
from boletos_carteiras
where saldo < -10
order by saldo;
