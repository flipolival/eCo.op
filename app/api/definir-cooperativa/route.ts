import { NextRequest, NextResponse } from 'next/server'
import { exigirUtilizador } from '@/lib/sessao'
import { dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { limparTexto } from '@/lib/notificacoesServidor'
import { erroServidor } from '@/lib/erroServidor'

/**
 * Define (ou remove) a cooperativa do utilizador que faz o pedido, fora do
 * momento do registo. Fica sempre pendente até um administrador confirmar em
 * /admin/cooperativas. A pessoa é identificada pela sessão (cookies): esta
 * rota nunca aceita um userId vindo do cliente.
 */
export async function POST(request: NextRequest) {
  const sessao = await exigirUtilizador()
  if (sessao.erro) return sessao.erro
  const { user, supabase } = sessao

  const corpo = await request.json().catch(() => ({}))
  const nomeLimpo = limparTexto(corpo?.cooperativaNome, 150)
  const userId = user.id

  if (!(await dentroDoLimite(supabase, `definir-cooperativa:${userId}`, 20, 3600))) return respostaLimite()

  // Quem já é membro confirmado de alguma cooperativa gere as suas cooperativas
  // em "As minhas cooperativas"; este campo antigo do perfil não lhes mexe.
  const { count: pertencas } = await supabase
    .from('cooperativa_membros')
    .select('cooperativa_id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if ((pertencas || 0) > 0) return NextResponse.json({ ok: true, semAlteracao: true })

  const { data: existente } = await supabase
    .from('perfis')
    .select('cooperativa_nome')
    .eq('user_id', userId)
    .maybeSingle()

  // Se a pessoa já estava confirmada com este mesmo nome, não mexe em nada.
  if (nomeLimpo && existente?.cooperativa_nome?.toLowerCase() === nomeLimpo.toLowerCase()) {
    return NextResponse.json({ ok: true, semAlteracao: true })
  }

  const { error } = await supabase
    .from('perfis')
    .update({ cooperativa_nome: nomeLimpo, cooperativa_confirmada: false })
    .eq('user_id', userId)

  if (error) return erroServidor('definir-cooperativa', error, 'Não foi possível definir a cooperativa.', 500)

  return NextResponse.json({ ok: true, confirmada: false })
}
