import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const { userId, titulo, mensagem, link } = await request.json()

  if (!userId || !titulo) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const vapidPublica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const vapidPrivada = process.env.VAPID_PRIVATE_KEY

  if (!vapidPublica || !vapidPrivada) {
    // Chaves VAPID ainda não configuradas — não é um erro fatal, só
    // significa que o push real ainda não está ligado neste ambiente.
    return NextResponse.json({ enviado: false, motivo: 'VAPID não configurado.' })
  }

  webpush.setVapidDetails('mailto:contacto@tinspirar.org', vapidPublica, vapidPrivada)

  const supabase = obterClienteAdmin()
  const { data: subscricoes } = await supabase
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId)

  if (!subscricoes || subscricoes.length === 0) {
    return NextResponse.json({ enviado: false, motivo: 'Sem subscrições push.' })
  }

  const payload = JSON.stringify({ titulo, mensagem, link })

  await Promise.all(
    subscricoes.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.chave_p256dh, auth: sub.chave_auth },
          },
          payload
        )
      } catch (erro) {
        const codigoHttp = (erro as { statusCode?: number } | null)?.statusCode
        // Subscrição expirada/inválida (o utilizador desinstalou, limpou
        // dados, etc.) — remove-a para não voltarmos a tentar em vão.
        if (codigoHttp === 404 || codigoHttp === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id)
        }
      }
    })
  )

  return NextResponse.json({ enviado: true })
}
