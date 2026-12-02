import { createHmac } from 'crypto'
import { compararSegredo } from '@/lib/compararSegredo'
import { lerEnv } from '@/lib/env'

/**
 * Assinatura dos links de /api/convite-ics. A rota serve um .ics a partir do
 * nosso domínio sem exigir sessão, por isso só pode servir eventos que NÓS
 * gerámos (no email de convite): quem não tiver a chave não consegue fabricar
 * um link com título/descrição à escolha.
 *
 * Usa ICS_SIGNING_SECRET; se não existir, deriva a chave da chave de serviço
 * do Supabase (com separação de domínio, para não servir para mais nada).
 */
export type CamposConviteIcs = {
  titulo: string
  dataInicio: string
  descricao?: string | null
  dataFim?: string | null
  horaInicio?: string | null
  horaFim?: string | null
  link?: string | null
  uid: string
}

function chave(): Buffer | null {
  const base = lerEnv('ICS_SIGNING_SECRET') ?? lerEnv('SUPABASE_SERVICE_ROLE_KEY')
  if (!base) return null
  return createHmac('sha256', base).update('ecoop:convite-ics:v1').digest()
}

function forma(c: CamposConviteIcs): string {
  // JSON de uma lista com ordem fixa: sem ambiguidade entre campos.
  return JSON.stringify([c.titulo, c.dataInicio, c.descricao ?? '', c.dataFim ?? '', c.horaInicio ?? '', c.horaFim ?? '', c.link ?? '', c.uid])
}

/** Assina os campos. Devolve null se não há chave configurada (não se gera link). */
export function assinarConviteIcs(campos: CamposConviteIcs): string | null {
  const k = chave()
  if (!k) return null
  return createHmac('sha256', k).update(forma(campos)).digest('base64url')
}

/** Falha fechado: sem chave configurada ou sem assinatura, nunca é válida. */
export function assinaturaConviteValida(campos: CamposConviteIcs, assinatura: string | null): boolean {
  if (!assinatura || assinatura.length > 100) return false
  const esperada = assinarConviteIcs(campos)
  return !!esperada && compararSegredo(esperada, assinatura)
}
