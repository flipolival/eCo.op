import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'
import { erroServidor } from '@/lib/erroServidor'

/**
 * Funde duas cooperativas duplicadas: tudo o que era de `removerId`
 * (membros, pedidos, mensagens, dados) passa para `manterId`, e `removerId`
 * é apagada. Só administradores (perfis.eh_admin), pela sessão iniciada.
 */
export async function POST(request: NextRequest) {
  // Primeiro a autenticação, depois o corpo do pedido.
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const corpo = (await request.json().catch(() => null)) as { manterId?: unknown; removerId?: unknown } | null
  const manterId = corpo?.manterId
  const removerId = corpo?.removerId
  if (typeof manterId !== 'string' || typeof removerId !== 'string' || manterId === removerId) {
    return NextResponse.json({ error: 'Escolhe duas cooperativas diferentes.' }, { status: 400 })
  }

  const { error } = await supabase.rpc('fundir_cooperativas', { p_manter: manterId, p_remover: removerId })
  if (error) return erroServidor('admin/fundir-cooperativas', error, 'Não foi possível fundir as cooperativas.', 400)

  // O número de produtores cobertos pode ter mudado: ajusta a mensalidade.
  try {
    await recalcularSubscricaoCooperativa(manterId)
  } catch {
    // A fusão já está feita; a quantidade é reajustada na próxima alteração.
  }

  return NextResponse.json({ ok: true })
}
