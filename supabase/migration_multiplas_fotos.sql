-- ============================================================
-- Permite várias fotos por publicação (serviço, item da Biblioteca
-- de Coisas, material do Roteiro) em vez de uma só. `foto_url`
-- mantém-se sincronizado com a primeira foto de `fotos_urls`, para
-- não partir código existente que ainda lê só `foto_url`.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table boletos_servicos add column if not exists fotos_urls text[] not null default '{}';
alter table biblioteca_itens add column if not exists fotos_urls text[] not null default '{}';
alter table materiais_circulares add column if not exists fotos_urls text[] not null default '{}';

update boletos_servicos set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';
update biblioteca_itens set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';
update materiais_circulares set fotos_urls = array[foto_url] where foto_url is not null and fotos_urls = '{}';
