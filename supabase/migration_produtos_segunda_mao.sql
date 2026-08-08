-- ============================================================
-- O Mercado só permitia publicar produtos a quem tem conta de
-- produtor. Acrescenta a possibilidade de qualquer utilizador
-- vender um item pessoal em segunda mão, à semelhança de como já
-- pode publicar coisas para emprestar na Biblioteca de Coisas —
-- aqui é para vender, não emprestar.
--
-- Um produto passa a poder pertencer a um produtor (produtor_id,
-- como já acontecia) OU diretamente a um utilizador (user_id, novo)
-- — nunca aos dois. A coluna "segunda_mao" identifica estes
-- artigos pessoais nas listagens.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table produtos alter column produtor_id drop not null;
alter table produtos add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table produtos add column if not exists segunda_mao boolean not null default false;

alter table produtos drop constraint if exists produtos_dono_unico;
alter table produtos add constraint produtos_dono_unico check (
  (produtor_id is not null and user_id is null) or
  (produtor_id is null and user_id is not null)
);

create index if not exists idx_produtos_user on produtos(user_id);

-- Um utilizador gere os seus próprios artigos em segunda mão, tal
-- como um produtor já gere os seus produtos (política existente,
-- não é afetada — as duas coexistem, cada uma cobrindo os produtos
-- com o respetivo dono preenchido).
create policy "Utilizador gere os seus artigos em segunda mão"
  on produtos for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
