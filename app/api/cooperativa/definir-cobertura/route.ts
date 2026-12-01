import { NextRequest, NextResponse } from 'next/server'
import { obterClienteAdmin, recalcularSubscricaoCooperativa } from '@/lib/mensalidade'
import { exigirUtilizador } from '@/lib/sessao'
import { erroServidor } from '@/lib/erroServidor'

/**
 * Marca (ou desmarca) um produtor como coberto pela mensalidade da
 * cooperativa. Só pode ser chamada por outro membro confirmado da
 * mesma cooperativa (identificado pela sessão, nunca por um id enviado
 * pelo cliente). Produtores não cobertos continuam a pagar a
 * mensalidade individual.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const requesterId = sessao.user.id

  const { cooperativaId, targetUserId, coberto } = await request.json()

  if (!cooperativaId || !targetUserId || typeof coberto !== 'boolean') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const admin = obterClienteAdmin()

  const { data: linhaRequester } = await admin
    .from('cooperativa_membros')
    .select('user_id')
    .eq('user_id', requesterId)
    .eq('cooperativa_id', cooperativaId)
    .maybeSingle()
  if (!linhaRequester) {
    return NextResponse.json({ error: 'Só membros confirmados desta cooperativa podem gerir a cobertura.' }, { status: 403 })
  }

  const { data: linhaAlvo } = await admin
    .from('cooperativa_membros')
    .select('user_id, perfis!inner(tipo)')
    .eq('user_id', targetUserId)
    .eq('cooperativa_id', cooperativaId)
    .eq('perfis.tipo', 'produtor')
    .maybeSingle()
  if (!linhaAlvo) {
    return NextResponse.json({ error: 'Este utilizador não é um produtor confirmado desta cooperativa.' }, { status: 400 })
  }

  const { error } = await admin
    .from('cooperativa_membros')
    .update({ coberto: coberto })
    .eq('user_id', targetUserId)
    .eq('cooperativa_id', cooperativaId)

  if (error) return erroServidor('cooperativa/definir-cobertura', error, 'Não foi possível atualizar a cobertura.', 500)

  await recalcularSubscricaoCooperativa(cooperativaId)

  return NextResponse.json({ ok: true })
}
