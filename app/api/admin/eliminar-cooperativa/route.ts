import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'
import { lerCorpoJson } from '@/lib/corpoJson'
import { removerFicheirosPorUrl, removerPasta } from '@/lib/storageFicheiros'

/**
 * Elimina uma cooperativa. Os membros, pedidos de entrada e mensagens do
 * grupo desaparecem com ela (on delete cascade). Recusa se tiver uma
 * subscrição Stripe: cancela-se primeiro, para não ficar a cobrar.
 * Só administradores (perfis.eh_admin).
 */
export async function POST(request: NextRequest) {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { id } = await lerCorpoJson(request)
  if (typeof id !== 'string') return NextResponse.json({ error: 'Cooperativa em falta.' }, { status: 400 })

  const { data: cooperativa } = await supabase
    .from('cooperativas')
    .select('id, nome, stripe_subscription_id, foto_url')
    .eq('id', id)
    .maybeSingle()
  if (!cooperativa) return NextResponse.json({ error: 'A cooperativa não existe.' }, { status: 404 })

  if (cooperativa.stripe_subscription_id) {
    return NextResponse.json(
      { error: 'Esta cooperativa tem uma subscrição Stripe ativa. Cancela-a primeiro (ou, se é uma duplicada, funde-a na que tem cobrança).' },
      { status: 409 }
    )
  }

  const { error } = await supabase.from('cooperativas').delete().eq('id', id)
  if (error) return erroServidor('admin/eliminar-cooperativa', error, 'Não foi possível eliminar a cooperativa.', 400)

  // Os logos já não são precisos: apaga a pasta da cooperativa (todas as versões) e o logo
  // atual, que pode estar noutra pasta (pedido de registo). Falhar aqui não desfaz a eliminação.
  try {
    await removerPasta(supabase, 'avatares', `cooperativas/${id}`)
    await removerFicheirosPorUrl(supabase, [cooperativa.foto_url])
  } catch (erroFicheiros) {
    console.error('[admin/eliminar-cooperativa] não foi possível apagar os logos', id, erroFicheiros)
  }

  return NextResponse.json({ ok: true })
}
