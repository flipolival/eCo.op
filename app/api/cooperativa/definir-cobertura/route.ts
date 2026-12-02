import { NextRequest, NextResponse } from 'next/server'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'
import { exigirUtilizador, criarClienteServico } from '@/lib/sessao'
import { erroServidor } from '@/lib/erroServidor'
import { dentroDoLimite } from '@/lib/limiteTaxa'
import { UUID_REGEX } from '@/lib/notificacoesServidor'

/**
 * Marca (ou desmarca) um produtor como coberto pela mensalidade da
 * cooperativa. Isto muda a quantidade da subscrição Stripe (e a fatura), por
 * isso só pode ser chamada por um administrador da cooperativa
 * (admin_de_cooperativa) ou pelo administrador geral da eCo.op, identificados
 * pela sessão, nunca por um id enviado pelo cliente. Produtores não cobertos
 * continuam a pagar a mensalidade individual.
 *
 * Se o Stripe falhar, a alteração na base de dados é revertida, para a lista
 * de cobertos e a fatura não ficarem desencontradas.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const requesterId = sessao.user.id

  const corpo = await request.json().catch(() => null)
  const cooperativaId = typeof corpo?.cooperativaId === 'string' ? corpo.cooperativaId : ''
  const targetUserId = typeof corpo?.targetUserId === 'string' ? corpo.targetUserId : ''
  const coberto = corpo?.coberto

  if (!UUID_REGEX.test(cooperativaId) || !UUID_REGEX.test(targetUserId) || typeof coberto !== 'boolean') {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const admin = criarClienteServico()

  // Cada pedido pode mexer na subscrição Stripe: limita por pessoa (falha fechado).
  if (!(await dentroDoLimite(admin, `cobertura:${requesterId}`, 60, 3600, { falharFechado: true }))) {
    return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez mais tarde.' }, { status: 429 })
  }

  // Administrador geral da eCo.op ou administrador desta cooperativa.
  const { data: perfilRequester, error: erroPerfil } = await admin
    .from('perfis')
    .select('eh_admin')
    .eq('user_id', requesterId)
    .maybeSingle()
  if (erroPerfil) return erroServidor('cooperativa/definir-cobertura', erroPerfil, 'Não foi possível verificar as permissões.', 500)

  if (!perfilRequester?.eh_admin) {
    const { data: eAdmin, error: erroAdmin } = await admin.rpc('admin_de_cooperativa', {
      p_cooperativa_id: cooperativaId,
      p_user: requesterId,
    })
    if (erroAdmin) return erroServidor('cooperativa/definir-cobertura', erroAdmin, 'Não foi possível verificar as permissões.', 500)
    if (eAdmin !== true) {
      return NextResponse.json({ error: 'Só os administradores da cooperativa podem gerir a cobertura.' }, { status: 403 })
    }
  }

  const { data: linhaAlvo } = await admin
    .from('cooperativa_membros')
    .select('user_id, coberto, perfis!inner(tipo)')
    .eq('user_id', targetUserId)
    .eq('cooperativa_id', cooperativaId)
    .eq('perfis.tipo', 'produtor')
    .maybeSingle()
  if (!linhaAlvo) {
    return NextResponse.json({ error: 'Este utilizador não é um produtor confirmado desta cooperativa.' }, { status: 400 })
  }
  const cobertoAnterior = !!linhaAlvo.coberto

  const { error } = await admin
    .from('cooperativa_membros')
    .update({ coberto })
    .eq('user_id', targetUserId)
    .eq('cooperativa_id', cooperativaId)

  if (error) return erroServidor('cooperativa/definir-cobertura', error, 'Não foi possível atualizar a cobertura.', 500)

  try {
    await recalcularSubscricaoCooperativa(cooperativaId)
  } catch (e) {
    // O Stripe (ou a contagem) falhou: desfaz a alteração para a base de dados
    // continuar a refletir o que está faturado.
    const { error: erroReversao } = await admin
      .from('cooperativa_membros')
      .update({ coberto: cobertoAnterior })
      .eq('user_id', targetUserId)
      .eq('cooperativa_id', cooperativaId)
    if (erroReversao) {
      console.error('[cooperativa/definir-cobertura] não foi possível reverter a cobertura; será corrigida no próximo recálculo:', erroReversao)
    }
    return erroServidor(
      'cooperativa/definir-cobertura',
      e,
      'Não foi possível atualizar a subscrição da cooperativa. A cobertura não foi alterada; tenta outra vez daqui a pouco.',
      502
    )
  }

  return NextResponse.json({ ok: true })
}
