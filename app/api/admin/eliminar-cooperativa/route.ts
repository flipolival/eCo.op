import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { erroServidor } from '@/lib/erroServidor'

/**
 * Elimina uma cooperativa. Os membros, pedidos de entrada e mensagens do
 * grupo desaparecem com ela (on delete cascade). Recusa se tiver uma
 * subscrição Stripe: cancela-se primeiro, para não ficar a cobrar.
 * Só administradores (perfis.eh_admin).
 */
export async function POST(request: NextRequest) {
  const { id } = await request.json()
  if (typeof id !== 'string') return NextResponse.json({ error: 'Cooperativa em falta.' }, { status: 400 })

  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { data: cooperativa } = await supabase
    .from('cooperativas')
    .select('id, nome, stripe_subscription_id')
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

  return NextResponse.json({ ok: true })
}
