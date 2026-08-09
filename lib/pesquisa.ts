// Correspondência de pesquisa tolerante a plural/singular, masculino/
// feminino e pequenos erros de escrita — usada em todos os motores de
// pesquisa do site (Mercado, Biblioteca de Coisas, Banco de Serviços,
// Roteiro de Materiais, Fórum, etc.), tanto no filtro em JavaScript como
// como referência para o que se pretende obter ao pesquisar na base de dados.

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function tokenizar(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

// Gera variantes plausíveis de plural/singular e masculino/feminino em
// português para uma palavra já normalizada (sem acentos, minúscula).
function gerarVariantes(palavra: string): string[] {
  const variantes = new Set<string>([palavra])

  if (palavra.endsWith('oes')) variantes.add(palavra.slice(0, -3) + 'ao')
  if (palavra.endsWith('aes')) variantes.add(palavra.slice(0, -3) + 'ao')
  if (palavra.endsWith('ao')) {
    variantes.add(palavra.slice(0, -2) + 'oes')
    variantes.add(palavra + 's')
  }
  if (palavra.endsWith('is') && palavra.length > 3) {
    variantes.add(palavra.slice(0, -2) + 'l')
  }
  if (palavra.endsWith('l')) {
    variantes.add(palavra.slice(0, -1) + 'is')
  }
  if (palavra.endsWith('es') && palavra.length > 3) {
    variantes.add(palavra.slice(0, -2))
  }
  if (palavra.endsWith('s') && !palavra.endsWith('es')) {
    variantes.add(palavra.slice(0, -1))
  }
  if (!palavra.endsWith('s')) {
    variantes.add(palavra + 's')
    variantes.add(palavra + 'es')
  }
  // Palavras terminadas em "m" fazem plural em "ns" (jardim -> jardins,
  // berbequim -> berbequins) e vice-versa.
  if (palavra.endsWith('m')) variantes.add(palavra.slice(0, -1) + 'ns')
  if (palavra.endsWith('ns')) variantes.add(palavra.slice(0, -2) + 'm')

  if (palavra.endsWith('o')) variantes.add(palavra.slice(0, -1) + 'a')
  if (palavra.endsWith('a')) variantes.add(palavra.slice(0, -1) + 'o')
  if (palavra.endsWith('os')) variantes.add(palavra.slice(0, -2) + 'as')
  if (palavra.endsWith('as')) variantes.add(palavra.slice(0, -2) + 'os')

  return [...variantes]
}

function distanciaLevenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m

  const linha = new Array(n + 1)
  for (let j = 0; j <= n; j++) linha[j] = j

  for (let i = 1; i <= m; i++) {
    let anterior = linha[0]
    linha[0] = i
    for (let j = 1; j <= n; j++) {
      const temp = linha[j]
      linha[j] = a[i - 1] === b[j - 1] ? anterior : 1 + Math.min(anterior, linha[j], linha[j - 1])
      anterior = temp
    }
  }
  return linha[n]
}

function palavraCorresponde(consulta: string, alvo: string): boolean {
  if (consulta === alvo) return true
  // Só se aplica correspondência por substring/erro de escrita a partir de
  // 3 letras — evita que palavras muito curtas (ex: "a", "de") produzam
  // falsos positivos por estarem contidas em quase qualquer palavra maior.
  if (consulta.length < 3 || alvo.length < 3) return false
  if (alvo.includes(consulta) || consulta.includes(alvo)) return true
  // Tolerância a pequenos erros de escrita — quanto mais curta a palavra,
  // menor a margem, para não gerar demasiados falsos positivos.
  const limite = consulta.length <= 9 ? 1 : 2
  return distanciaLevenshtein(consulta, alvo) <= limite
}

/**
 * Indica se um termo de pesquisa (uma ou várias palavras) corresponde a
 * algum dos campos de texto dados. Cada palavra da pesquisa tem de
 * corresponder a pelo menos uma palavra de algum campo — por
 * correspondência direta, por uma variante plausível de plural/singular
 * ou masculino/feminino, ou por estar a uma pequena distância de edição
 * (tolerando erros de escrita).
 */
export function pesquisaCorresponde(termo: string, campos: (string | null | undefined)[]): boolean {
  const palavrasConsulta = tokenizar(termo)
  if (palavrasConsulta.length === 0) return true

  const palavrasAlvo = tokenizar(campos.filter(Boolean).join(' '))
  if (palavrasAlvo.length === 0) return false

  return palavrasConsulta.every((palavraConsulta) => {
    const variantes = gerarVariantes(palavraConsulta)
    return palavrasAlvo.some((palavraAlvo) =>
      variantes.some((variante) => palavraCorresponde(variante, palavraAlvo))
    )
  })
}

/**
 * Indica se pelo menos uma palavra do termo de pesquisa corresponde a
 * pelo menos uma das palavras-chave dadas (tolerante a plural/singular,
 * masculino/feminino e pequenos erros de escrita). Ao contrário de
 * pesquisaCorresponde, não exige que todas as palavras do termo batam
 * certo — serve para detetar a que categoria/assunto uma pesquisa geral
 * pertence a partir de uma lista de palavras-chave representativas,
 * onde nenhuma palavra-chave sozinha cobre tudo o que o utilizador pode escrever.
 */
export function algumaPalavraCorresponde(termo: string, palavrasChave: string[]): boolean {
  const palavrasConsulta = tokenizar(termo)
  if (palavrasConsulta.length === 0) return false

  const palavrasAlvo = tokenizar(palavrasChave.join(' '))
  if (palavrasAlvo.length === 0) return false

  return palavrasConsulta.some((palavraConsulta) => {
    const variantes = gerarVariantes(palavraConsulta)
    return palavrasAlvo.some((palavraAlvo) =>
      variantes.some((variante) => palavraCorresponde(variante, palavraAlvo))
    )
  })
}
