import { NextRequest, NextResponse } from 'next/server'
import { obterClienteAdmin, recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

/**
 * Marca (ou desmarca) um produtor como coberto pela mensalidade da
 * cooperativa. Só pode ser chamada por outro membro confirmado da
 * mesma cooperativa. Produtores não cobertos continuam a pagar a
 * mensalidade individual.
 */
export async function POST(request: NextRequest) {
  const { requesterId, cooperativaId, targetUserId, coberto } = await request.json()

  if (!requesterId || !cooperativaId || !targetUserId || typeof coberto !== 'boolean') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const admin = obterClienteAdmin()

  const { data: perfilRequester } = await admin
    .from('perfis')
    .select('cooperativa_id, cooperativa_confirmada')
    .eq('user_id', requesterId)
    .maybeSingle()

  const requesterEhMembro = !!(perfilRequester?.cooperativa_confirmada && perfilRequester.cooperativa_id === cooperativaId)
  if (!requesterEhMembro) {
    return NextResponse.json({ error: 'Só membros confirmados desta cooperativa podem gerir a cobertura.' }, { status: 403 })
  }

  const { data: perfilAlvo } = await admin
    .from('perfis')
    .select('cooperativa_id, cooperativa_confirmada, tipo')
    .eq('user_id', targetUserId)
    .maybeSingle()

  const alvoEhProdutorDaCooperativa = !!(
    perfilAlvo?.cooperativa_confirmada &&
    perfilAlvo.cooperativa_id === cooperativaId &&
    perfilAlvo.tipo === 'produtor'
  )
  if (!alvoEhProdutorDaCooperativa) {
    return NextResponse.json({ error: 'Este utilizador não é um produtor confirmado desta cooperativa.' }, { status: 400 })
  }

  const { error } = await admin
    .from('perfis')
    .update({ cooperativa_coberto: coberto })
    .eq('user_id', targetUserId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await recalcularSubscricaoCooperativa(cooperativaId)

  return NextResponse.json({ ok: true })
}
