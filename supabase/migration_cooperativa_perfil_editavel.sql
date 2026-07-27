-- ============================================================
-- Campos de contacto/apresentação do perfil público de cada
-- cooperativa (descrição, localização, contactos), editáveis por
-- qualquer membro confirmado dessa cooperativa.
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists descricao text;
alter table cooperativas add column if not exists localidade text;
alter table cooperativas add column if not exists email_publico text;
alter table cooperativas add column if not exists site text;
alter table cooperativas add column if not exists telefone text;

-- Não damos uma policy de "update" genérica na tabela — isso deixaria
-- qualquer membro alterar também os campos de faturação (stripe_*,
-- estado, email_faturacao) via API direta. Em vez disso, esta função
-- só mexe nos campos de apresentação pública, e verifica a membership
-- internamente (security definer).
create or replace function public.atualizar_perfil_cooperativa(
  p_cooperativa_id uuid,
  p_descricao text,
  p_localidade text,
  p_email_publico text,
  p_site text,
  p_telefone text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.membro_confirmado_da_cooperativa(p_cooperativa_id) then
    raise exception 'Só membros confirmados desta cooperativa podem editar o perfil.';
  end if;

  update cooperativas set
    descricao = nullif(trim(p_descricao), ''),
    localidade = nullif(trim(p_localidade), ''),
    email_publico = nullif(trim(p_email_publico), ''),
    site = nullif(trim(p_site), ''),
    telefone = nullif(trim(p_telefone), '')
  where id = p_cooperativa_id;
end;
$$;

grant execute on function public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text) to authenticated;
