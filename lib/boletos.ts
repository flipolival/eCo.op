import type { SupabaseClient } from '@supabase/supabase-js'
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
export async function obterDiasSemUso(userId: string, cliente: SupabaseClient = createClient()): Promise<number | null> {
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

export { TAXA_DEPRECIACAO_DIARIA } from '@/lib/depreciacao'

/**
 * Vai buscar o saldo atual do utilizador com sessão iniciada, já com a
 * depreciação (1% ao dia) aplicada. Se ainda não tiver carteira, é criada
 * com o saldo inicial.
 *
 * Tudo isto acontece no servidor (função Postgres obter_saldo_atual, ver
 * supabase/migration_boletos_transferencia_segura.sql): o cliente já não
 * tem permissão para escrever nas carteiras. A função atua sempre sobre
 * auth.uid(), por isso o primeiro argumento é ignorado — mantém-se só para
 * não alterar todos os sítios que a chamam (todos passam o próprio id).
 *
 * Aceita opcionalmente um cliente Supabase já criado — necessário para ser
 * chamada a partir de Server Components (cliente com os cookies da sessão).
 */
export async function obterSaldoAtual(_userId: string, cliente: SupabaseClient = createClient()): Promise<number> {
  const supabase = cliente

  const { data, error } = await supabase.rpc('obter_saldo_atual')

  if (error || data === null || data === undefined) {
    console.error('Erro ao obter o saldo de boletos:', error)
    return 0
  }

  return Number(data)
}

/**
 * Limite de crédito: nenhum utilizador pode ficar com menos do que isto.
 * Tem de coincidir com o check "saldo_minimo_check" em boletos_carteiras e
 * com c_saldo_minimo em transferir_boletos (supabase/migration_unificar_limite_saldo.sql).
 */
export const SALDO_MINIMO = -10

/**
 * Transfere boletos do utilizador com sessão iniciada para outro (usado ao
 * concluir uma troca). Quem paga é sempre o utilizador autenticado: a origem
 * é decidida no servidor (auth.uid()) e não pode ser passada pelo cliente.
 *
 * A transferência é atómica e feita numa única função Postgres
 * (transferir_boletos): aplica a depreciação a ambas as carteiras, verifica
 * o saldo mínimo, move os boletos e regista as duas transações. Se algo
 * falhar, nada é alterado. Lança um erro (com a mensagem do servidor) se a
 * transferência for recusada, por exemplo se deixasse quem paga abaixo do
 * limite mínimo de SALDO_MINIMO boletos.
 */
export async function transferirBoletos(
  paraUserId: string,
  valor: number,
  trocaId: string,
  descricao: string
) {
  const supabase = createClient()

  const { error } = await supabase.rpc('transferir_boletos', {
    p_para: paraUserId,
    p_valor: valor,
    p_troca_id: trocaId,
    p_descricao: descricao,
  })

  if (error) {
    throw new Error(error.message)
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
