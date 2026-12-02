import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { normalizarRamos } from '@/lib/ramosCooperativa'
import { encontrarCooperativaPorNome } from '@/lib/nomeCooperativa'
import { erroServidor } from '@/lib/erroServidor'
import { lerCorpoJson } from '@/lib/corpoJson'
import { normalizarSite } from '@/lib/urlSite'

const vazioParaNulo = (v: unknown) => {
  const texto = typeof v === 'string' ? v.trim() : ''
  return texto === '' ? null : texto
}

/**
 * Um administrador edita qualquer cooperativa: nome, descrição, contactos,
 * ramos e logo (foto_url). Só administradores (perfis.eh_admin).
 */
export async function POST(request: NextRequest) {
  // Primeiro as permissões, depois o corpo.
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { id, nome, descricao, localidade, email_publico, site, telefone, ramos, foto_url } = await lerCorpoJson(request)
  if (typeof id !== 'string') return NextResponse.json({ error: 'Cooperativa em falta.' }, { status: 400 })

  const nomeLimpo = typeof nome === 'string' ? nome.trim() : ''
  if (!nomeLimpo) return NextResponse.json({ error: 'O nome não pode ficar vazio.' }, { status: 400 })

  // Site com esquema (https://) e formato válido; a base de dados tem um CHECK equivalente.
  const siteNormalizado = normalizarSite(site)
  if (!siteNormalizado.ok) return NextResponse.json({ error: 'O endereço do site não é válido (ex.: https://www.exemplo.pt).' }, { status: 400 })

  const { data: atual } = await supabase.from('cooperativas').select('id').eq('id', id).maybeSingle()
  if (!atual) return NextResponse.json({ error: 'A cooperativa não existe.' }, { status: 404 })

  // Outro registo com o mesmo nome (sem maiúsculas/acentos/apóstrofos) seria uma duplicada.
  const igual = await encontrarCooperativaPorNome(supabase, nomeLimpo)
  if (igual && igual.id !== id) {
    return NextResponse.json({ error: `Já existe uma cooperativa chamada "${igual.nome}". Usa "Fundir" para as juntar.` }, { status: 409 })
  }

  const { error } = await supabase
    .from('cooperativas')
    .update({
      nome: nomeLimpo,
      descricao: vazioParaNulo(descricao),
      localidade: vazioParaNulo(localidade),
      email_publico: vazioParaNulo(email_publico),
      site: siteNormalizado.url,
      telefone: vazioParaNulo(telefone),
      ramos: normalizarRamos(ramos),
      foto_url: vazioParaNulo(foto_url),
    })
    .eq('id', id)
  if (error) return erroServidor('admin/editar-cooperativa', error, error.code === '23505' ? 'Já existe uma cooperativa com esse nome.' : 'Não foi possível editar a cooperativa.', error.code === '23505' ? 409 : 400)

  // O nome da cooperativa principal guardado nos perfis dos membros acompanha o novo nome.
  await supabase.from('perfis').update({ cooperativa_nome: nomeLimpo }).eq('cooperativa_id', id)

  return NextResponse.json({ ok: true })
}
