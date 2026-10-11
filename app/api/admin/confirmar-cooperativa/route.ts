import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'

function obterClienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function verificarEhAdmin(supabase: ReturnType<typeof obterClienteAdmin>, userId: string) {
  const { data } = await supabase.from('perfis').select('eh_admin').eq('user_id', userId).maybeSingle()
  return !!data?.eh_admin
}

async function notificar(baseUrl: string, userId: string, tipo: string, titulo: string, mensagem: string, link: string) {
  try {
    await fetch(`${baseUrl}/api/notificar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, tipo, titulo, mensagem, link }),
    })
  } catch {
    // Falha silenciosa: não deve bloquear a ação de administração por
    // causa da notificação.
  }
}

/**
 * Confirma ou rejeita (remove) o pedido de cooperativa de alguém.
 * Só pode ser usada por uma conta marcada como administradora
 * (perfis.eh_admin = true).
 */
export async function POST(request: NextRequest) {
  const { adminUserId, targetUserId, acao } = await request.json()

  if (!adminUserId || !targetUserId || !['confirmar', 'rejeitar'].includes(acao)) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }

  const supabase = obterClienteAdmin()
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

  const ehAdmin = await verificarEhAdmin(supabase, adminUserId)
  if (!ehAdmin) {
    return NextResponse.json({ error: 'Sem permissões de administrador.' }, { status: 403 })
  }

  const { data: perfilAlvo } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_id')
    .eq('user_id', targetUserId)
    .maybeSingle()

  if (acao === 'rejeitar') {
    const nomeCooperativa = perfilAlvo?.cooperativa_nome

    const { error } = await supabase
      .from('perfis')
      .update({ cooperativa_nome: null, cooperativa_confirmada: false, cooperativa_id: null, cooperativa_coberto: false })
      .eq('user_id', targetUserId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    await supabase.from('cooperativa_registos').update({ estado: 'rejeitado' }).eq('user_id', targetUserId).eq('estado', 'pendente')
    await supabase.from('cooperativa_pedidos').update({ estado: 'rejeitado', respondido_em: new Date().toISOString() }).eq('user_id', targetUserId).eq('estado', 'pendente')

    if (perfilAlvo?.cooperativa_id) await recalcularSubscricaoCooperativa(perfilAlvo.cooperativa_id)

    await notificar(
      baseUrl,
      targetUserId,
      'cooperativa_rejeitada',
      'O teu pedido de cooperativa não foi confirmado',
      nomeCooperativa
        ? `A tua pertença à cooperativa "${nomeCooperativa}" não foi confirmada por um administrador. Se achas que isto é um engano, contacta-nos ou tenta de novo em Perfil.`
        : 'O teu pedido de cooperativa não foi confirmado por um administrador. Se achas que isto é um engano, contacta-nos ou tenta de novo em Perfil.',
      '/perfil'
    )

    return NextResponse.json({ ok: true })
  }

  if (!perfilAlvo?.cooperativa_nome) {
    return NextResponse.json({ error: 'Este pedido não tem nome de cooperativa.' }, { status: 400 })
  }

  // Garante que existe uma cooperativa com este nome (case-insensitive).
  const { data: existente } = await supabase
    .from('cooperativas')
    .select('id')
    .ilike('nome', perfilAlvo.cooperativa_nome)
    .maybeSingle()

  let cooperativaId = existente?.id
  if (!cooperativaId) {
    // Se o pedido veio de "Registar cooperativa", usa os dados de contacto indicados aí.
    const { data: registo } = await supabase
      .from('cooperativa_registos')
      .select('id, email, localidade, descricao')
      .eq('user_id', targetUserId)
      .eq('estado', 'pendente')
      .ilike('nome', perfilAlvo.cooperativa_nome)
      .maybeSingle()

    const { data: nova, error: erroNova } = await supabase
      .from('cooperativas')
      .insert({
        nome: perfilAlvo.cooperativa_nome,
        email_publico: registo?.email ?? null,
        localidade: registo?.localidade ?? null,
        descricao: registo?.descricao ?? null,
      })
      .select('id')
      .single()
    if (erroNova) return NextResponse.json({ error: erroNova.message }, { status: 500 })
    cooperativaId = nova.id
  }

  await supabase.from('cooperativa_registos').update({ estado: 'confirmado' }).eq('user_id', targetUserId).eq('estado', 'pendente')
  await supabase.from('cooperativa_pedidos').update({ estado: 'confirmado', respondido_em: new Date().toISOString() }).eq('user_id', targetUserId).eq('estado', 'pendente')

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_confirmada: true, cooperativa_id: cooperativaId })
    .eq('user_id', targetUserId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await recalcularSubscricaoCooperativa(cooperativaId)

  await notificar(
    baseUrl,
    targetUserId,
    'cooperativa_confirmada',
    'A tua pertença à cooperativa foi confirmada!',
    `Um administrador confirmou a tua pertença à cooperativa "${perfilAlvo.cooperativa_nome}". Já tens acesso às vantagens associadas.`,
    '/perfil'
  )

  return NextResponse.json({ ok: true })
}
