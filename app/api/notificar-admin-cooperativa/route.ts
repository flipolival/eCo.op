import { NextResponse } from 'next/server'

/**
 * Já não avisa a administração geral quando alguém indica que pertence a uma
 * cooperativa: os pedidos de entrada são geridos pelos administradores de cada
 * cooperativa. A administração geral só recebe pedidos de registo de
 * cooperativas novas (feitos em "Registar cooperativa").
 * Mantida só para não partir os ecrãs que ainda a chamam.
 */
export async function POST() {
  return NextResponse.json({ enviado: false, motivo: 'A administração geral já não recebe estes avisos.' })
}
