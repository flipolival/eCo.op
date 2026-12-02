import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { obterTipoProduto, type TipoProduto } from '@/lib/categorias'
import { criarClienteServico } from '@/lib/sessao'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'
import { erroServidor } from '@/lib/erroServidor'

type ProdutoPesquisa = {
  titulo: string
  segunda_mao: boolean | null
  produto_categorias: { categorias: { nome: string; tipo: string } | null }[] | null
}

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

function lerTipo(valor: string | null | undefined): TipoProduto {
  return valor === 'servicos' || valor === 'segunda-mao' ? valor : 'produtos'
}

// GET /api/pesquisas?q=tom&limit=6&tipo=produtos|servicos|segunda-mao
// Cada separador do Mercado tem a sua própria pesquisa, por isso tanto os
// "mais procurados" como as sugestões só incluem resultados do mesmo tipo.
// Sem "q": devolve os termos mais procurados nesse tipo.
// Com "q": devolve sugestões de autocompletar, combinando:
//   - títulos de produtos ativos desse tipo que contêm o termo escrito
//   - termos populares desse tipo já pesquisados por outros utilizadores
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const termo = (searchParams.get('q') || '').trim().slice(0, 100)
  const limite = Math.min(parseInt(searchParams.get('limit') || '8', 10) || 8, 20)
  const tipo = lerTipo(searchParams.get('tipo'))

  // Também a leitura é limitada por IP (o autocompletar faz um pedido por pausa
  // na escrita, por isso o teto é generoso). Falha fechado, como o POST.
  const servico = criarClienteServico()
  if (!(await dentroDoLimite(servico, `pesquisas-leitura:ip:${chaveCliente(request)}`, 600, 3600, { falharFechado: true }))) {
    return respostaLimite()
  }

  const supabase = getSupabase()

  if (!termo) {
    const { data, error } = await supabase
      .from('pesquisas_populares')
      .select('termo, contagem')
      .eq('tipo', tipo)
      .order('contagem', { ascending: false })
      .limit(limite)

    if (error) {
      console.error('Erro ao carregar pesquisas populares:', error.message)
      return NextResponse.json({ populares: [] })
    }
    return NextResponse.json({ populares: data || [] })
  }

  // No ilike, % e _ são caracteres especiais (e a barra invertida é o escape): escapam-se para
  // o termo ser procurado tal como foi escrito. As vírgulas viram espaços.
  const termoEscapado = termo.replace(/,/g, ' ').replace(/[\\%_]/g, '\\$&').trim()

  const [{ data: produtos }, { data: populares }] = await Promise.all([
    // Vai buscar mais linhas do que o limite porque o tipo (produtos /
    // serviços / 2ª mão) é determinado em JavaScript, depois de carregar.
    supabase
      .from('produtos')
      .select('titulo, segunda_mao, produto_categorias(categorias(nome, tipo))')
      .eq('ativo', true)
      .ilike('titulo', `%${termoEscapado}%`)
      .limit(100),
    supabase
      .from('pesquisas_populares')
      .select('termo, contagem')
      .eq('tipo', tipo)
      .ilike('termo', `%${termoEscapado.toLowerCase()}%`)
      .order('contagem', { ascending: false })
      .limit(limite),
  ])

  const produtosDoTipo = ((produtos || []) as unknown as ProdutoPesquisa[]).filter((p) =>
    obterTipoProduto({
      segunda_mao: p.segunda_mao ?? undefined,
      categorias: (p.produto_categorias || []).map((pc) => pc.categorias).filter((c): c is { nome: string; tipo: string } => !!c),
    }) === tipo
  )

  // Junta e remove duplicados (sem distinguir maiúsculas/minúsculas), título dos
  // produtos primeiro porque são resultados diretos e mais úteis.
  const vistos = new Set<string>()
  const sugestoes: string[] = []

  for (const p of produtosDoTipo) {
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

// POST /api/pesquisas { termo: string, tipo?: string }
// Regista/incrementa a contagem de um termo pesquisado num dado separador
// do Mercado, para alimentar o ranking de "mais procurados" desse separador.
export async function POST(request: NextRequest) {
  const { termo, tipo } = await request.json().catch(() => ({ termo: '', tipo: '' }))
  const termoLimpo = (termo || '').trim()

  if (!termoLimpo || termoLimpo.length > 100) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  // Endpoint público que incrementa contadores: limita por IP, para não se
  // conseguir inflacionar os "mais procurados". Falha fechado.
  const servico = criarClienteServico()
  if (!(await dentroDoLimite(servico, `pesquisas:ip:${chaveCliente(request)}`, 60, 3600, { falharFechado: true }))) {
    return respostaLimite()
  }

  // A função só é executável pelo service_role (ver
  // migration_pesquisas_tipo_e_acesso.sql): é este limite por IP que protege
  // o ranking, por isso a chamada tem de passar sempre por aqui.
  const { error } = await servico.rpc('registar_pesquisa', {
    termo_pesquisado: termoLimpo,
    tipo_pesquisa: lerTipo(tipo),
  })

  if (error) {
    return erroServidor('pesquisas', error, 'Não foi possível registar a pesquisa.', 500, { ok: false })
  }
  return NextResponse.json({ ok: true })
}
