import { NextRequest, NextResponse } from 'next/server'
import { erroServidor } from '@/lib/erroServidor'
import { exigirUtilizador } from '@/lib/sessao'
import { chavesPushValidas, endpointPushValido } from '@/lib/pushEndpoint'

// POST /api/push-subscricao { subscription }
// Quem pede é identificado pela sessão (cookies), nunca por um userId ou token
// enviados no corpo.
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, servico } = sessao

  const corpo = await request.json().catch(() => null)
  const subscription = corpo?.subscription

  // O servidor vai fazer pedidos a este URL: só serviços de push conhecidos.
  if (!endpointPushValido(subscription?.endpoint)) {
    return NextResponse.json({ error: 'Subscrição inválida.' }, { status: 400 })
  }
  const chaves = chavesPushValidas(subscription?.keys)
  if (!chaves) {
    return NextResponse.json({ error: 'Subscrição inválida.' }, { status: 400 })
  }
  const endpoint: string = subscription.endpoint

  const { data: existente, error: erroLeitura } = await servico
    .from('push_subscriptions')
    .select('id, user_id, chave_p256dh, chave_auth')
    .eq('endpoint', endpoint)
    .maybeSingle()
  if (erroLeitura) {
    return erroServidor('push-subscricao', erroLeitura, 'Não foi possível guardar a subscrição.', 500)
  }

  if (!existente) {
    const { error } = await servico.from('push_subscriptions').insert({
      user_id: user.id,
      endpoint,
      chave_p256dh: chaves.p256dh,
      chave_auth: chaves.auth,
    })
    // 23505: outro pedido criou o mesmo endpoint entretanto. O cliente repete.
    if (error?.code === '23505') {
      return NextResponse.json({ error: 'Tenta outra vez.' }, { status: 409 })
    }
    if (error) {
      return erroServidor('push-subscricao', error, 'Não foi possível guardar a subscrição.', 500)
    }
    return NextResponse.json({ ok: true })
  }

  // O endpoint já existe. Só se passa para esta conta se quem pede provar que
  // controla a subscrição (as chaves p256dh/auth só o browser que subscreveu
  // as conhece): é o caso de outra pessoa iniciar sessão no mesmo
  // dispositivo. Saber apenas o endpoint não chega para tirar a subscrição
  // a outra pessoa.
  const mesmaPessoa = existente.user_id === user.id
  const mesmasChaves = existente.chave_p256dh === chaves.p256dh && existente.chave_auth === chaves.auth
  if (!mesmaPessoa && !mesmasChaves) {
    return NextResponse.json({ error: 'Subscrição inválida.' }, { status: 409 })
  }

  const { error } = await servico
    .from('push_subscriptions')
    .update({ user_id: user.id, chave_p256dh: chaves.p256dh, chave_auth: chaves.auth })
    .eq('id', existente.id)
    .eq('user_id', existente.user_id)
  if (error) {
    return erroServidor('push-subscricao', error, 'Não foi possível guardar a subscrição.', 500)
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/push-subscricao { endpoint }
export async function DELETE(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, servico } = sessao

  const corpo = await request.json().catch(() => null)
  const endpoint = corpo?.endpoint
  if (typeof endpoint !== 'string' || !endpoint || endpoint.length > 2048) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const { error } = await servico.from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', user.id)
  if (error) {
    return erroServidor('push-subscricao', error, 'Não foi possível remover a subscrição.', 500)
  }
  return NextResponse.json({ ok: true })
}
