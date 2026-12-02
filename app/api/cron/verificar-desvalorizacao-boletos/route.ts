import { NextRequest, NextResponse } from 'next/server'
import { percentagemPerdida } from '@/lib/depreciacao'
import { criarClienteServico } from '@/lib/sessao'
import { criarNotificacao } from '@/lib/notificacoesServidor'
import { compararSegredo } from '@/lib/compararSegredo'
import { lerEnv } from '@/lib/env'

// Limite de duração da função na Vercel (segundos). Sem isto vale o padrão do
// plano, e com muitos utilizadores o envio de emails esbarrava nele a meio.
export const maxDuration = 60

// Limiares de desvalorização (do maior para o menor, para encontrar
// logo o mais alto já atingido) desde a última transação de uso.
const LIMIARES = [0.9, 0.75, 0.5, 0.25, 0.1]

const TAMANHO_PAGINA = 500

// Notificações (com email) enviadas em simultâneo, para não correr uma a uma
// mas também sem rebentar o limite de pedidos por segundo do serviço de email.
const TAMANHO_LOTE = 5

// Pára de começar lotes novos um pouco antes do maxDuration. O que ficar por
// avisar não se perde: "ultimo_limiar_notificado" só é gravado depois do aviso,
// por isso a execução seguinte continua daí.
const ORCAMENTO_MS = (maxDuration - 10) * 1000

/**
 * Verificação periódica (Vercel Cron, ver vercel.json): percorre todas
 * as carteiras de boletos e avisa, por notificação na app e por email,
 * quem tiver desvalorizado 10%, 25%, 50%, 75% ou 90% desde a última
 * vez que usou os boletos (recebeu ou pagou). Cada limiar só é
 * avisado uma vez — "ultimo_limiar_notificado" guarda o maior já
 * avisado, e volta a 0 assim que a carteira é usada de novo
 * (ver transferirBoletos em lib/boletos.ts).
 */
export async function GET(request: NextRequest) {
  // Sem CRON_SECRET definido a rota fica fechada (antes, o "segredo" passava
  // a ser a string "Bearer undefined" e qualquer pessoa conseguia chamá-la).
  const segredo = lerEnv('CRON_SECRET')
  if (!segredo) {
    console.error('CRON_SECRET não está definido — pedido ao cron recusado.')
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const cabecalhoAutorizacao = request.headers.get('authorization') ?? ''
  if (!compararSegredo(cabecalhoAutorizacao, `Bearer ${segredo}`)) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const supabase = criarClienteServico()
  const inicio = Date.now()

  let desde = 0
  let notificados = 0
  let verificados = 0
  let falhas = 0
  let falhasLimiar = 0
  let parcial = false

  while (true) {
    // order() dá uma paginação estável (sem ele, range() pode saltar/repetir linhas).
    const { data: carteiras, error } = await supabase
      .from('boletos_carteiras')
      .select('user_id, saldo, ultimo_limiar_notificado')
      .gt('saldo', 0)
      .order('user_id')
      .range(desde, desde + TAMANHO_PAGINA - 1)

    if (error || !carteiras || carteiras.length === 0) break

    // Uma única consulta por página para saber a data do último uso de cada
    // carteira (antes era uma consulta por carteira, em série).
    const { data: usos, error: erroUsos } = await supabase.rpc('ultimo_uso_boletos', {
      ids: carteiras.map((c) => c.user_id),
    })
    if (erroUsos) {
      console.error('Cron boletos: falha em ultimo_uso_boletos', erroUsos)
      return NextResponse.json({ error: 'Erro ao consultar os últimos usos.' }, { status: 500 })
    }
    const ultimoUso = new Map<string, number>(
      ((usos || []) as { user_id: string; ultimo_uso: string }[]).map((u) => [u.user_id, new Date(u.ultimo_uso).getTime()])
    )

    const agora = Date.now()
    const pendentes: { userId: string; limiar: number; diasSemUso: number }[] = []
    for (const carteira of carteiras) {
      verificados++

      const instanteUso = ultimoUso.get(carteira.user_id)
      if (instanteUso === undefined) continue // nunca usou — sem transação de uso para servir de base
      const diasSemUso = (agora - instanteUso) / (1000 * 60 * 60 * 24)

      const perdida = percentagemPerdida(diasSemUso)
      const limiarAtingido = LIMIARES.find(
        (limiar) => perdida >= limiar && (carteira.ultimo_limiar_notificado || 0) < limiar
      )
      if (!limiarAtingido) continue

      pendentes.push({ userId: carteira.user_id, limiar: limiarAtingido, diasSemUso })
    }

    // Os avisos vão em lotes pequenos em paralelo (e não um a um) e param
    // antes de a função ser cortada pela Vercel.
    for (let i = 0; i < pendentes.length; i += TAMANHO_LOTE) {
      if (Date.now() - inicio > ORCAMENTO_MS) {
        parcial = true
        break
      }
      const resultados = await Promise.allSettled(
        pendentes.slice(i, i + TAMANHO_LOTE).map(async ({ userId, limiar, diasSemUso }) => {
          const percentagem = Math.round(limiar * 100)
          // Chamada direta (sem HTTP para /api/notificar).
          const enviado = await criarNotificacao(supabase, {
            userId,
            tipo: 'boletos_desvalorizado',
            titulo: `Os teus boletos já perderam ${percentagem}% do valor`,
            mensagem: `Não usas os teus boletos há mais de ${Math.floor(diasSemUso)} dias e já perderam ${percentagem}% do valor desde a última vez que os usaste. Usa-os antes que percam mais valor.`,
            link: '/banco-boletos/carteira',
          })
          // false = a notificação não chegou a ser gravada (erro de base de dados).
          // Fica por avisar e a execução seguinte tenta outra vez. (Pessoa que
          // desativou os avisos de boletos conta como sucesso: não há nada a
          // enviar e o limiar avança.)
          if (!enviado) {
            falhas++
            return false
          }

          // Se isto falhar depois de o aviso já ter sido criado, o limiar não
          // avança e amanhã a pessoa receberia o mesmo aviso outra vez: por isso
          // tenta-se duas vezes e, se continuar a falhar, fica registado.
          let erroLimiar: unknown = null
          for (let tentativa = 0; tentativa < 2; tentativa++) {
            const { error } = await supabase
              .from('boletos_carteiras')
              .update({ ultimo_limiar_notificado: limiar })
              .eq('user_id', userId)
            erroLimiar = error
            if (!error) break
          }
          if (erroLimiar) {
            falhasLimiar++
            console.error('Cron boletos: aviso enviado mas o limiar não foi gravado (pode repetir-se)', { userId, limiar }, erroLimiar)
          }
          return true
        })
      )
      for (const r of resultados) {
        if (r.status === 'fulfilled' && r.value) notificados++
        else if (r.status === 'rejected') console.error('Cron boletos: falha ao notificar', r.reason)
      }
    }
    if (parcial) break

    if (carteiras.length < TAMANHO_PAGINA) break
    desde += TAMANHO_PAGINA
  }

  return NextResponse.json({ ok: true, verificados, notificados, falhas, falhasLimiar, parcial })
}
