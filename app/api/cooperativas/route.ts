import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Devolve a lista de nomes de cooperativas já indicados por alguém
 * na plataforma (confirmados ou não), para alimentar as sugestões
 * no campo "Nome da cooperativa" ao registar/editar perfil.
 */
export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase
    .from('perfis')
    .select('cooperativa_nome')
    .not('cooperativa_nome', 'is', null)

  if (error) {
    return NextResponse.json({ nomes: [] })
  }

  const vistos = new Set<string>()
  const nomes: string[] = []
  for (const linha of data || []) {
    const nome = (linha as any).cooperativa_nome as string
    const chave = nome.toLowerCase()
    if (!vistos.has(chave)) {
      vistos.add(chave)
      nomes.push(nome)
    }
  }

  return NextResponse.json({ nomes })
}
