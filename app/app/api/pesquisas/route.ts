import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// GET /api/pesquisas?q=tom&limit=6
// Sem "q": devolve os termos mais procurados (para a lista de "mais procurados").
// Com "q": devolve sugestões de autocompletar, combinando:
//   - títulos de produtos ativos que começam/contêm o termo escrito
//   - termos populares já pesquisados por outros utilizadores
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const termo = (searchParams.get('q') || '').trim()
  const limite = Math.min(parseInt(searchParams.get('limit') || '8', 10) || 8, 20)
  const supabase = getSupabase()

  if (!termo) {
    const { data, error } = await supabase
      .from('pesquisas_populares')
      .select('termo, contagem')
      .order('contagem', { ascending: false })
      .limit(limite)

    if (error) {
      console.error('Erro ao carregar pesquisas populares:', error.message)
      return NextResponse.json({ populares: [] })
    }
    return NextResponse.json({ populares: data || [] })
  }

  const termoEscapado = termo.replace(/[%,]/g, ' ').trim()

  const [{ data: produtos }, { data: populares }] = await Promise.all([
    supabase
      .from('produtos')
      .select('titulo')
      .eq('ativo', true)
      .ilike('titulo', `%${termoEscapado}%`)
      .limit(limite),
    supabase
      .from('pesquisas_populares')
      .select('termo, contagem')
      .ilike('termo', `%${termoEscapado.toLowerCase()}%`)
      .order('contagem', { ascending: false })
      .limit(limite),
  ])

  // Junta e remove duplicados (sem distinguir maiúsculas/minúsculas), título dos
  // produtos primeiro porque são resultados diretos e mais úteis.
  const vistos = new Set<string>()
  const sugestoes: string[] = []

  for (const p of produtos || []) {
    const chave = p.titulo.toLowerCase()
    if (!vistos.has(chave)) {
      vistos.add(chave)
      sugestoes.push(p.titulo)
    }
  }
  for (const t of populares || []) {
    const chave = t.termo.toLowerCase()
    if (!vistos.has(chave)) {
      vistos.add(chave)
      sugestoes.push(t.termo)
    }
  }

  return NextResponse.json({ sugestoes: sugestoes.slice(0, limite) })
}

// POST /api/pesquisas { termo: string }
// Regista/incrementa a contagem de um termo pesquisado, para alimentar
// o ranking de "mais procurados" e as sugestões futuras.
export async function POST(request: NextRequest) {
  const { termo } = await request.json().catch(() => ({ termo: '' }))
  const termoLimpo = (termo || '').trim()

  if (!termoLimpo || termoLimpo.length > 100) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const supabase = getSupabase()
  const { error } = await supabase.rpc('registar_pesquisa', { termo_pesquisado: termoLimpo })

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
