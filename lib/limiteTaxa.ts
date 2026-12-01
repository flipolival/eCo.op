import { createHash } from 'crypto'
import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Limite de pedidos guardado na base de dados (funciona em serverless, onde
 * a memória não é partilhada entre pedidos). Usa a função SQL
 * consumir_limite (ver migration_proteger_notificacoes_e_limites.sql):
 * devolve false quando a chave já fez "max" pedidos nos últimos
 * "janelaSegundos" (máximo suportado: 1 dia). Precisa do cliente de serviço.
 *
 * Se a função ainda não existir (migração por correr) ou a base de dados
 * falhar, por omissão deixa passar e regista o erro, para não deixar a app
 * inutilizável. Em pontos onde abusar sai caro ou é fácil (contadores,
 * envio de email), passa { falharFechado: true }: nesse caso um erro conta
 * como "limite atingido" e o pedido é recusado.
 */
export async function dentroDoLimite(
  supabase: SupabaseClient,
  chave: string,
  max: number,
  janelaSegundos: number,
  opcoes: { falharFechado?: boolean } = {}
): Promise<boolean> {
  const { data, error } = await supabase.rpc('consumir_limite', {
    p_chave: chave,
    p_max: max,
    p_janela_segundos: janelaSegundos,
  })
  if (error) {
    console.error(
      `[limiteTaxa] não foi possível verificar o limite (${opcoes.falharFechado ? 'pedido recusado' : 'pedido deixado passar'}):`,
      error.message
    )
    return !opcoes.falharFechado
  }
  return data === true
}

/**
 * Identifica quem faz um pedido anónimo, para o limitar. Guarda só um hash
 * do IP. Atrás da Vercel, x-forwarded-for é definido pela plataforma; noutros
 * alojamentos convém confirmar que o proxy o sobrescreve.
 */
export function chaveCliente(request: Request): string {
  const ip =
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'desconhecido'
  return createHash('sha256')
    .update(ip + (process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || ''))
    .digest('hex')
    .slice(0, 32)
}

export function respostaLimite() {
  return NextResponse.json({ error: 'Demasiados pedidos. Tenta outra vez daqui a pouco.' }, { status: 429 })
}
