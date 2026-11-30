import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { criarClienteServico } from '@/lib/sessao'
import { chaveCliente, dentroDoLimite, respostaLimite } from '@/lib/limiteTaxa'

/**
 * Cooperativas conhecidas da Rede de Cooperativas Integrais
 * (https://redecoopintegral.org/mapa/), para sugerir mesmo a quem
 * ainda ninguém tenha indicado na plataforma.
 */
const COOPERATIVAS_REDE = [
  'Actyva',
  'A Geradora',
  'Alma Ohanna',
  'Cesta',
  'CoopAMO - Cooperativa Agricultura e Mar do Oeste',
  'Cooperativa da Terra',
  'Cooperativa Uma Boa Questão',
  'Coop 99',
  'Converge Cooperativa da Cova da Beira',
  'Eira Cooperativa',
  'Farol do Colibri',
  'Minga',
  'Raiz Minhota',
  'Regenerativa',
  'Rizoma',
  "T'Inspirar",
  'Bicicultura',
  'Colmeia62',
  'Coopérnico',
  'Estação Cooperativa de Casa Branca',
  'Fescoop',
  'LogicaBIOCOOP',
  'Pronobis',
  'Youth Coop',
  'Grupo de Consumo das Caldas da Rainha',
  'Humus',
]

/**
 * Devolve a lista de nomes de cooperativas já indicados por alguém
 * na plataforma (confirmados ou não), para alimentar as sugestões
 * no campo "Nome da cooperativa" ao registar/editar perfil.
 */
export async function GET(request: Request) {
  // Rota pública que lê a tabela de perfis: limitada por IP.
  if (!(await dentroDoLimite(criarClienteServico(), `cooperativas:ip:${chaveCliente(request)}`, 120, 3600))) {
    return respostaLimite()
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase
    .from('perfis')
    .select('cooperativa_nome')
    .not('cooperativa_nome', 'is', null)
    .limit(2000)

  const vistos = new Set<string>()
  const nomes: string[] = []

  for (const nome of COOPERATIVAS_REDE) {
    vistos.add(nome.toLowerCase())
    nomes.push(nome)
  }

  if (!error) {
    for (const linha of data || []) {
      const nome = (linha as { cooperativa_nome: string }).cooperativa_nome
      const chave = nome.toLowerCase()
      if (!vistos.has(chave)) {
        vistos.add(chave)
        nomes.push(nome)
      }
    }
  }

  return NextResponse.json({ nomes })
}
