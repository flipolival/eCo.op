import { createClient } from '@/lib/supabase'

/**
 * Devolve há quantos dias os boletos do utilizador não são usados
 * (i.e., desde a última transação que não seja de mera depreciação —
 * um crédito recebido ou um débito pago). Se nunca tiver havido
 * nenhuma transação de uso, devolve null (conta ainda "fresca").
 *
 * Aceita opcionalmente um cliente Supabase já criado — necessário
 * para ser chamada a partir do servidor (ex: verificação periódica
 * de desvalorização), onde é preciso usar o cliente admin em vez do
 * cliente de browser, já que não há uma sessão de utilizador.
 */
export async function obterDiasSemUso(userId: string, cliente: any = createClient()): Promise<number | null> {
  const supabase = cliente

  const { data: ultimaTransacao } = await supabase
    .from('boletos_transacoes')
    .select('criado_em')
    .eq('user_id', userId)
    .in('tipo', ['credito', 'debito'])
    .order('criado_em', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!ultimaTransacao) return null

  const diasPassados = (Date.now() - new Date(ultimaTransacao.criado_em).getTime()) / (1000 * 60 * 60 * 24)
  return diasPassados
}

export const TAXA_DEPRECIACAO_DIARIA = 0.01 // 1% ao dia

/**
 * Vai buscar o saldo atual de um utilizador, aplicando a depreciação
 * proporcional ao tempo passado desde a última atualização, e persiste
 * o valor já depreciado (para não recalcular sempre desde a mesma base).
 * Se o utilizador ainda não tiver carteira, cria uma com o saldo inicial.
 *
 * Aceita opcionalmente um cliente Supabase já criado (ver nota em
 * obterDiasSemUso).
 */
export async function obterSaldoAtual(userId: string, cliente: any = createClient()): Promise<number> {
  const supabase = cliente

  let { data: carteira } = await supabase
    .from('boletos_carteiras')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (!carteira) {
    const { data: novaCarteira } = await supabase
      .from('boletos_carteiras')
      .insert({ user_id: userId })
      .select('*')
      .single()
    carteira = novaCarteira
  }

  if (!carteira) return 0

  const diasPassados = Math.floor(
    (Date.now() - new Date(carteira.atualizado_em).getTime()) / (1000 * 60 * 60 * 24)
  )

  // Só atualiza quando já passou pelo menos 1 dia completo (24h) desde a
  // última vez — evita registar depreciações minúsculas a cada consulta.
  if (diasPassados < 1) return carteira.saldo

  const saldoDepreciado = carteira.saldo * Math.pow(1 - TAXA_DEPRECIACAO_DIARIA, diasPassados)
  const valorPerdido = carteira.saldo - saldoDepreciado

  // Avança a "última atualização" exatamente pelos dias completos já
  // contabilizados (em vez de saltar para "agora"), para não perder as
  // horas restantes do dia em curso na próxima verificação.
  const novaDataAtualizacao = new Date(
    new Date(carteira.atualizado_em).getTime() + diasPassados * 24 * 60 * 60 * 1000
  )

  await supabase
    .from('boletos_carteiras')
    .update({ saldo: saldoDepreciado, atualizado_em: novaDataAtualizacao.toISOString() })
    .eq('user_id', userId)

  if (valorPerdido > 0.0001) {
    await supabase.from('boletos_transacoes').insert({
      user_id: userId,
      tipo: 'depreciacao',
      valor: -valorPerdido,
      descricao: `Deterioração de ${diasPassados} dia(s)`,
      saldo_antes: carteira.saldo,
    })
  }

  return saldoDepreciado
}

export const SALDO_MINIMO = -10

/**
 * Transfere boletos entre dois utilizadores (usado ao concluir uma troca).
 * Aplica primeiro a depreciação a ambas as carteiras, para garantir que a
 * transferência parte de saldos atualizados. Recusa a transferência (lança
 * um erro) se deixasse quem paga abaixo do limite mínimo de -100 boletos.
 */
export async function transferirBoletos(
  deUserId: string,
  paraUserId: string,
  valor: number,
  trocaId: string,
  descricao: string
) {
  const supabase = createClient()

  const saldoOrigem = await obterSaldoAtual(deUserId)
  await obterSaldoAtual(paraUserId) // garante que a carteira do destinatário existe e está atualizada

  const novoSaldoOrigem = saldoOrigem - valor

  if (novoSaldoOrigem < SALDO_MINIMO) {
    throw new Error(
      `Esta transação deixaria o saldo em ${novoSaldoOrigem.toFixed(2)} boletos, abaixo do limite mínimo de ${SALDO_MINIMO}.`
    )
  }

  const { data: carteiraDestino } = await supabase
    .from('boletos_carteiras')
    .select('*')
    .eq('user_id', paraUserId)
    .maybeSingle()

  const novoSaldoDestino = (carteiraDestino?.saldo || 0) + valor

  // "ultimo_limiar_notificado" volta a 0: esta transação conta como uso,
  // por isso o aviso de desvalorização por falta de uso deve recomeçar.
  await supabase
    .from('boletos_carteiras')
    .update({ saldo: novoSaldoOrigem, atualizado_em: new Date().toISOString(), ultimo_limiar_notificado: 0 })
    .eq('user_id', deUserId)

  await supabase
    .from('boletos_carteiras')
    .update({ saldo: novoSaldoDestino, atualizado_em: new Date().toISOString(), ultimo_limiar_notificado: 0 })
    .eq('user_id', paraUserId)

  const { error: erroTransacoes } = await supabase.from('boletos_transacoes').insert([
    { user_id: deUserId, troca_id: trocaId, tipo: 'debito', valor: -valor, descricao, saldo_antes: saldoOrigem },
    { user_id: paraUserId, troca_id: trocaId, tipo: 'credito', valor, descricao, saldo_antes: carteiraDestino?.saldo || 0 },
  ])

  if (erroTransacoes) {
    throw new Error('Os saldos foram atualizados, mas houve um erro ao registar a transação no histórico: ' + erroTransacoes.message)
  }
}

/**
 * Calcula o custo total de um empréstimo na Biblioteca de Coisas, consoante
 * o tipo de taxa do item: valor fixo total, ou multiplicado por cada dia,
 * semana ou mês entre a data de início e a data prevista de devolução.
 * Se não houver datas definidas (para tipos que não sejam 'total'), assume
 * a unidade mínima de 1 (ex: pelo menos 1 dia/semana/mês).
 */
export function calcularCustoEmprestimo(
  taxaUnitaria: number,
  tipoTaxa: string,
  dataInicio?: string | null,
  dataFim?: string | null
): number {
  if (tipoTaxa === 'total' || !taxaUnitaria) return taxaUnitaria

  if (!dataInicio || !dataFim) return taxaUnitaria // sem datas, assume 1 unidade

  const inicio = new Date(dataInicio).getTime()
  const fim = new Date(dataFim).getTime()
  const diasTotais = Math.max(1, Math.ceil((fim - inicio) / (1000 * 60 * 60 * 24)))

  let unidades = diasTotais
  if (tipoTaxa === 'semana') unidades = Math.ceil(diasTotais / 7)
  if (tipoTaxa === 'mes') unidades = Math.ceil(diasTotais / 30)

  return taxaUnitaria * Math.max(1, unidades)
}
