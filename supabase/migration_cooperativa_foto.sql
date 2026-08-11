-- ============================================================
-- Permite às cooperativas ter uma foto de perfil, tal como já
-- acontece com as comunidades. Reutiliza o bucket "avatares" (já
-- usado para fotos de comunidades, em "comunidades/{id}/...").
-- Executar no editor SQL do Supabase.
-- ============================================================

alter table cooperativas add column if not exists foto_url text;

-- A função muda de assinatura (novo parâmetro), por isso é preciso
-- remover a versão antiga antes de recriar.
drop function if exists public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text);

create or replace function public.atualizar_perfil_cooperativa(
  p_cooperativa_id uuid,
  p_descricao text,
  p_localidade text,
  p_email_publico text,
  p_site text,
  p_telefone text,
  p_foto_url text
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
    telefone = nullif(trim(p_telefone), ''),
    foto_url = p_foto_url
  where id = p_cooperativa_id;
end;
$$;

grant execute on function public.atualizar_perfil_cooperativa(uuid, text, text, text, text, text, text) to authenticated;
