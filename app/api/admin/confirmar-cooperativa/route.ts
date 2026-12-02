import { NextRequest, NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'
import { recalcularSubscricaoCooperativa } from '@/lib/mensalidade'
import { encontrarCooperativaPorNome } from '@/lib/nomeCooperativa'
import { listarAdministradores } from '@/lib/pedidosCooperativa'
import { criarNotificacao } from '@/lib/notificacoesServidor'
import type { SupabaseClient } from '@supabase/supabase-js'
import { erroServidor } from '@/lib/erroServidor'
import { lerCorpoJson } from '@/lib/corpoJson'

async function notificar(supabase: SupabaseClient, userId: string, tipo: string, titulo: string, mensagem: string, link: string) {
  try {
    await criarNotificacao(supabase, { userId, tipo, titulo, mensagem, link })
  } catch {
    // Falha silenciosa: não deve bloquear a ação de administração por
    // causa da notificação.
  }
}

/**
 * Confirma ou rejeita o registo de uma cooperativa nova (quem a registou fica
 * como primeiro administrador) ou um pedido de entrada numa
 * cooperativa que ainda não tem administradores. Os pedidos de entrada em
 * cooperativas que já têm administradores são geridos por eles, não por esta rota.
 * Confirma ou rejeita um pedido de cooperativa de alguém (cooperativaNome
 * identifica qual, já que uma pessoa pode ter vários pedidos; se faltar,
 * usa o pedido guardado no perfil). Só pode ser usada por uma conta marcada
 * como administradora (perfis.eh_admin = true), identificada pela sessão
 * (cookies) e nunca por um id enviado pelo cliente.
 */
export async function POST(request: NextRequest) {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return autorizacao.erro
  const { supabase } = autorizacao

  const { targetUserId, acao, cooperativaNome } = await lerCorpoJson(request)

  if (typeof targetUserId !== 'string' || !targetUserId || (acao !== 'confirmar' && acao !== 'rejeitar')) {
    return NextResponse.json({ error: 'Dados em falta.' }, { status: 400 })
  }


  const { data: perfilAlvo } = await supabase
    .from('perfis')
    .select('cooperativa_nome, cooperativa_confirmada')
    .eq('user_id', targetUserId)
    .maybeSingle()

  const nome: string | null = (typeof cooperativaNome === 'string' && cooperativaNome.trim()) || perfilAlvo?.cooperativa_nome || null
  if (!nome) {
    return NextResponse.json({ error: 'Este pedido não tem nome de cooperativa.' }, { status: 400 })
  }

  const agora = new Date().toISOString()
  const existente = await encontrarCooperativaPorNome(supabase, nome)

  // Cooperativa que já existe e tem administradores: são eles que confirmam a pertença.
  // A administração geral só confirma a pertença quando a cooperativa ainda não tem administradores.
  if (existente && (await listarAdministradores(supabase, existente.id)).length > 0) {
    return NextResponse.json(
      { error: 'Esta cooperativa já tem administradores: os pedidos de entrada são confirmados por eles.' },
      { status: 403 }
    )
  }

  // O pedido guardado no perfil só conta se for desta cooperativa e ainda não confirmado.
  const pendenteNoPerfil =
    !!perfilAlvo && !perfilAlvo.cooperativa_confirmada && perfilAlvo.cooperativa_nome?.toLowerCase() === nome.toLowerCase()

  if (acao === 'rejeitar') {
    await supabase.from('cooperativa_registos').update({ estado: 'rejeitado' }).eq('user_id', targetUserId).eq('estado', 'pendente').ilike('nome', nome)
    if (existente) {
      await supabase
        .from('cooperativa_pedidos')
        .update({ estado: 'rejeitado', respondido_em: agora })
        .eq('user_id', targetUserId)
        .eq('estado', 'pendente')
        .eq('cooperativa_id', existente.id)
    }
    if (pendenteNoPerfil) {
      await supabase
        .from('perfis')
        .update({ cooperativa_nome: null, cooperativa_confirmada: false, cooperativa_id: null, cooperativa_coberto: false })
        .eq('user_id', targetUserId)
    }

    await notificar(
      supabase,
      targetUserId,
      'cooperativa_rejeitada',
      'O teu pedido de cooperativa não foi confirmado',
      `A tua pertença à cooperativa "${nome}" não foi confirmada por um administrador. Se achas que isto é um engano, contacta-nos ou tenta de novo em As minhas cooperativas.`,
      '/perfil/cooperativa'
    )
    return NextResponse.json({ ok: true })
  }

  // Se o pedido veio de "Registar cooperativa", usa os dados indicados aí.
  const { data: registo } = await supabase
    .from('cooperativa_registos')
    .select('id, email, localidade, descricao, ponto, ramos, foto_url')
    .eq('user_id', targetUserId)
    .eq('estado', 'pendente')
    .ilike('nome', nome)
    .maybeSingle()

  let cooperativaId = existente?.id
  let criadaAgora = false
  if (!cooperativaId) {
    const { data: nova, error: erroNova } = await supabase
      .from('cooperativas')
      .insert({
        nome,
        email_publico: registo?.email ?? null,
        localidade: registo?.localidade ?? null,
        descricao: registo?.descricao ?? null,
        ponto: registo?.ponto ?? null,
        ramos: registo?.ramos ?? [],
        criado_por: targetUserId,
        foto_url: registo?.foto_url ?? null,
      })
      .select('id')
      .single()
    if (erroNova) {
      // Nome repetido (índice único): usa a cooperativa que já existe.
      const igual = erroNova.code === '23505' ? await encontrarCooperativaPorNome(supabase, nome) : null
      if (!igual) return erroServidor('admin/confirmar-cooperativa', erroNova, 'Não foi possível criar a cooperativa.', 500)
      cooperativaId = igual.id
    } else {
      cooperativaId = nova.id
      criadaAgora = true
    }
  }
  if (!cooperativaId) return NextResponse.json({ error: 'Não foi possível criar a cooperativa.' }, { status: 500 })

  // Passa a membro desta cooperativa (um trigger atualiza a cooperativa principal do perfil).
  const { error } = await supabase
    .from('cooperativa_membros')
    .upsert(
      { user_id: targetUserId, cooperativa_id: cooperativaId, ...(criadaAgora ? { e_admin: true } : {}) },
      { onConflict: 'user_id,cooperativa_id', ignoreDuplicates: true }
    )
  if (error) return erroServidor('admin/confirmar-cooperativa', error, 'Não foi possível confirmar a cooperativa.', 500)

  await supabase.from('cooperativa_registos').update({ estado: 'confirmado' }).eq('user_id', targetUserId).eq('estado', 'pendente').ilike('nome', nome)
  await supabase
    .from('cooperativa_pedidos')
    .update({ estado: 'confirmado', respondido_em: agora })
    .eq('user_id', targetUserId)
    .eq('estado', 'pendente')
    .eq('cooperativa_id', cooperativaId)

  await recalcularSubscricaoCooperativa(cooperativaId)

  await notificar(
    supabase,
    targetUserId,
    'cooperativa_confirmada',
    'A tua pertença à cooperativa foi confirmada!',
    `Um administrador confirmou a tua pertença à cooperativa "${nome}". Já tens acesso às vantagens associadas.`,
    '/perfil/cooperativa'
  )

  return NextResponse.json({ ok: true })
}
