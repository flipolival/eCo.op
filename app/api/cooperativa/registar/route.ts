import { NextRequest, NextResponse } from 'next/server'
import { createClient as createClientAdmin } from '@supabase/supabase-js'
import { createClient as createClientServer } from '@/lib/supabase-server'
import { EMAIL_ADMIN, enviarEmail, escaparHtml } from '@/lib/enviarEmail'

/**
 * Pedido para registar uma cooperativa nova na eCo.op. Fica pendente até um
 * administrador confirmar em /admin/cooperativas; só então a cooperativa é
 * criada (com os dados indicados aqui) e passa a aparecer na lista de
 * "Entrar numa cooperativa".
 */
export async function POST(request: NextRequest) {
  const corpo = await request.json()
  const nome = String(corpo.nome || '').trim()
  const email = String(corpo.email || '').trim()
  const localidade = String(corpo.localidade || '').trim() || null
  const descricao = String(corpo.descricao || '').trim() || null

  if (!nome || !email) return NextResponse.json({ error: 'Indica o nome e o email da cooperativa.' }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'O email da cooperativa não parece válido.' }, { status: 400 })
  }

  const sessao = await createClientServer()
  const { data: userData } = await sessao.auth.getUser()
  const user = userData.user
  if (!user) return NextResponse.json({ error: 'Inicia sessão para continuar.' }, { status: 401 })

  const supabase = createClientAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin

  const { data: perfil } = await supabase
    .from('perfis')
    .select('nome_exibicao, cooperativa_confirmada, cooperativa_nome')
    .eq('user_id', user.id)
    .maybeSingle()
  if (perfil?.cooperativa_confirmada) {
    return NextResponse.json({ error: `Já és membro confirmado de ${perfil.cooperativa_nome}.` }, { status: 400 })
  }

  const { data: existente } = await supabase.from('cooperativas').select('id').ilike('nome', nome).maybeSingle()
  if (existente) {
    return NextResponse.json({ error: 'Já existe uma cooperativa com este nome. Usa "Entrar numa cooperativa".', existe: true }, { status: 409 })
  }

  // Um só registo pendente de cada vez.
  await supabase.from('cooperativa_registos').delete().eq('user_id', user.id).eq('estado', 'pendente')
  const { error: erroRegisto } = await supabase.from('cooperativa_registos').insert({ user_id: user.id, nome, email, localidade, descricao })
  if (erroRegisto) return NextResponse.json({ error: erroRegisto.message }, { status: 500 })

  const { error: erroPerfil } = await supabase
    .from('perfis')
    .update({ cooperativa_nome: nome, cooperativa_confirmada: false, cooperativa_id: null })
    .eq('user_id', user.id)
  if (erroPerfil) return NextResponse.json({ error: erroPerfil.message }, { status: 500 })

  const enviado = await enviarEmail({
    para: EMAIL_ADMIN,
    assunto: `Novo registo de cooperativa: ${nome}`,
    html: `<div style="font-family: Georgia, serif; max-width: 480px; margin: 0 auto; color: #2b2620;">
      <h2 style="color: #2b3018;">Novo registo de cooperativa</h2>
      <p><strong>${escaparHtml(perfil?.nome_exibicao || 'Alguém')}</strong> pediu para registar a cooperativa <strong>${escaparHtml(nome)}</strong>.</p>
      <p>Email da cooperativa: ${escaparHtml(email)}${localidade ? `<br>Localidade: ${escaparHtml(localidade)}` : ''}</p>
      <p><a href="${siteUrl}/admin/cooperativas" style="background: #614051; color: white; padding: 0.6rem 1.2rem; border-radius: 6px; text-decoration: none; display: inline-block;">Rever pedidos</a></p>
    </div>`,
  })

  return NextResponse.json({ ok: true, enviado })
}
