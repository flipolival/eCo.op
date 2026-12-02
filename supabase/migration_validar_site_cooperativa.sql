-- ============================================================
-- MIGRAÇÃO: migration_validar_site_cooperativa.sql
-- ------------------------------------------------------------
-- cooperativas.site era guardado tal como escrito e usado em href: um
-- "www.x.pt" virava ligação relativa (partida). A app passa a gravar sempre
-- com esquema (lib/urlSite.ts) e a base de dados garante o formato.
--
--   1. Acrescenta "https://" aos sites antigos que não têm esquema.
--   2. O que, mesmo assim, não tem forma de site (espaços, sem domínio,
--      credenciais, outro esquema, > 300 caracteres) é LISTADO com um aviso
--      (RAISE NOTICE, visível no editor SQL) e posto a NULL, senão o CHECK
--      não podia ser criado.
--   3. CHECK: null, ou http(s)://anfitrião.domínio[/...] sem espaços nem
--      credenciais, com no máximo 300 caracteres. É o mesmo formato de
--      lib/urlSite.ts.
--
-- Seguro para correr mais do que uma vez.
-- ============================================================

-- 1) Esquema em falta (também "//www.x.pt")
update public.cooperativas
set site = 'https://' || regexp_replace(btrim(site), '^//', '')
where site is not null
  and btrim(site) <> ''
  and btrim(site) !~* '^[a-z][a-z0-9+.-]*://'
  and btrim(site) !~* '^(javascript|data|vbscript|file|mailto|tel|blob):';

-- Espaços nas pontas e valores vazios
update public.cooperativas set site = nullif(btrim(site), '') where site is not null and site is distinct from nullif(btrim(site), '');

-- 2) O que ainda não serve: avisa e limpa
do $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id, nome, site from public.cooperativas
    where site is not null
      and not (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300)
  loop
    raise notice 'Site inválido removido: % (%) -> %', r.nome, r.id, r.site;
    n := n + 1;
  end loop;

  if n > 0 then
    update public.cooperativas
    set site = null
    where site is not null
      and not (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300);
  end if;
  raise notice 'Sites inválidos postos a NULL: %', n;
end;
$$;

-- 3) CHECK
alter table public.cooperativas drop constraint if exists cooperativas_site_formato_chk;
alter table public.cooperativas
  add constraint cooperativas_site_formato_chk
  check (
    site is null
    or (site ~* '^https?://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?$' and length(site) <= 300)
  );
