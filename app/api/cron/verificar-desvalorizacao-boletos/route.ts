import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { obterDiasSemUso, TAXA_DEPRECIACAO_DIARIA } from '@/lib/boletos'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// Limiares de desvalorização (do maior para o menor, para encontrar
// logo o mais alto já atingido) desde a última transação de uso.
const LIMIARES = [0.9, 0.75, 0.5, 0.25, 0.1]

const TAMANHO_PAGINA = 500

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
  const segredo = process.env.CRON_SECRET
  if (!segredo) {
    console.error('CRON_SECRET não está definido — pedido ao cron recusado.')
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const cabecalhoAutorizacao = request.headers.get('authorization')
  if (cabecalhoAutorizacao !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const supabase = obterClienteAdmin()
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

  let desde = 0
  let notificados = 0
  let verificados = 0

  while (true) {
    const { data: carteiras, error } = await supabase
      .from('boletos_carteiras')
      .select('user_id, saldo, ultimo_limiar_notificado')
      .gt('saldo', 0)
      .range(desde, desde + TAMANHO_PAGINA - 1)

    if (error || !carteiras || carteiras.length === 0) break

    for (const carteira of carteiras) {
      verificados++

      const diasSemUso = await obterDiasSemUso(carteira.user_id, supabase)
      if (diasSemUso === null) continue // nunca usou — sem transação de uso para servir de base

      const percentagemPerdida = 1 - Math.pow(1 - TAXA_DEPRECIACAO_DIARIA, diasSemUso)
      const limiarAtingido = LIMIARES.find(
        (limiar) => percentagemPerdida >= limiar && (carteira.ultimo_limiar_notificado || 0) < limiar
      )
      if (!limiarAtingido) continue

      const percentagem = Math.round(limiarAtingido * 100)
      const enviado = await fetch(`${baseUrl}/api/notificar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: carteira.user_id,
          tipo: 'boletos_desvalorizado',
          titulo: `Os teus boletos já perderam ${percentagem}% do valor`,
          mensagem: `Não usas os teus boletos há mais de ${Math.floor(diasSemUso)} dias e já perderam ${percentagem}% do valor desde a última vez que os usaste. Usa-os antes que percam mais valor.`,
          link: '/banco-boletos/carteira',
        }),
      }).then((r) => r.ok).catch(() => false)

      if (enviado) {
        await supabase
          .from('boletos_carteiras')
          .update({ ultimo_limiar_notificado: limiarAtingido })
          .eq('user_id', carteira.user_id)
        notificados++
      }
    }

    if (carteiras.length < TAMANHO_PAGINA) break
    desde += TAMANHO_PAGINA
  }

  return NextResponse.json({ ok: true, verificados, notificados })
}
