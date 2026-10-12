import { NextResponse } from 'next/server'
import { exigirAdmin } from '@/lib/adminSessao'

/** Diz se quem pede é administrador (para mostrar controlos de administração). */
export async function GET() {
  const autorizacao = await exigirAdmin()
  if (autorizacao.erro) return NextResponse.json({ admin: false })
  return NextResponse.json({ admin: true })
}
