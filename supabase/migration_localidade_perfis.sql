-- ============================================================
-- Os produtores já podiam indicar a sua localidade, mas os
-- restantes utilizadores (compradores) não tinham essa opção —
-- o que deixava quem vende sem saber de onde é um comprador,
-- nem forma fácil de o contactar. Acrescenta um campo opcional
-- de localidade a todos os perfis (o contacto já é possível
-- através das mensagens internas, agora ligadas na página de
-- encomendas recebidas).
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table perfis add column if not exists localidade text;
