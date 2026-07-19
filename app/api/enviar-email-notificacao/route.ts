import { NextResponse } from 'next/server'

/**
 * ATENÇÃO: este endpoint ainda não envia emails reais.
 *
 * Para ativar o envio a sério, é preciso:
 * 1. Criar conta num serviço de envio de email (ex: Resend, SendGrid, Postmark).
 * 2. Guardar a API key desse serviço como variável de ambiente
 *    (ex: RESEND_API_KEY) no .env.local e nas definições do projeto
 *    em produção (Vercel).
 * 3. Ir buscar o email do destinatário a partir do userId (via
 *    supabase.auth.admin.getUserById, que precisa da service role key).
 * 4. Substituir o bloco abaixo pela chamada real ao serviço escolhido.
 *
 * Por agora, este endpoint só regista no log do servidor que um email
 * teria sido enviado, para que o resto da aplicação (as preferências,
 * o botão de ativar/desativar) já esteja pronto assim que o envio
 * real for ligado.
 */
export async function POST(request: Request) {
  const { userId, titulo, mensagem, link } = await request.json()

  console.log('[email de notificação - ainda não configurado]', {
    userId,
    titulo,
    mensagem,
    link,
  })

  return NextResponse.json({ enviado: false, motivo: 'Serviço de email ainda não configurado.' })
}
