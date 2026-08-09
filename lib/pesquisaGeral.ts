import { algumaPalavraCorresponde } from './pesquisa'

export type CategoriaPesquisa = {
  valor: string
  nome: string
  href: string
  suportaPesquisaUrl: boolean
  palavrasChave: string[]
}

export const CATEGORIAS_PESQUISA: CategoriaPesquisa[] = [
  {
    valor: 'mercado',
    nome: 'Mercado',
    href: '/produtos',
    suportaPesquisaUrl: true,
    palavrasChave: [
      'mercado', 'produto', 'produtos', 'comprar', 'vender', 'fruta', 'legume', 'legumes',
      'hortícola', 'hortícolas', 'tomate', 'tomates', 'batata', 'batatas', 'cebola', 'cerâmica',
      'artesanato', 'mel', 'queijo', 'ovos', 'pão', 'planta', 'plantas', 'flor', 'flores', 'doação',
    ],
  },
  {
    valor: 'banco-servicos',
    nome: 'Banco de Serviços',
    href: '/banco-servicos',
    suportaPesquisaUrl: false,
    palavrasChave: [
      'serviço', 'serviços', 'cuidar', 'cuidado', 'crianças', 'idosos', 'animais', 'aulas',
      'explicações', 'jardinagem', 'informática', 'reparar', 'reparação', 'conserto', 'canalizador',
      'eletricista', 'professor', 'explicador', 'cabeleireiro', 'boleto', 'boletos',
    ],
  },
  {
    valor: 'biblioteca',
    nome: 'Biblioteca de Coisas',
    href: '/biblioteca',
    suportaPesquisaUrl: false,
    palavrasChave: [
      'biblioteca', 'ferramenta', 'ferramentas', 'berbequim', 'furadeira', 'escada', 'martelo',
      'chave de fendas', 'emprestar', 'empréstimo', 'emprestado', 'livro', 'livros', 'jogo',
      'jogos', 'tenda', 'equipamento',
    ],
  },
  {
    valor: 'roteiro',
    nome: 'Roteiro de Materiais',
    href: '/cadeia-circular',
    suportaPesquisaUrl: false,
    palavrasChave: [
      'roteiro', 'material', 'materiais', 'composto', 'madeira', 'sobra', 'sobras', 'resíduo',
      'resíduos', 'reciclagem', 'reciclar', 'reaproveitar', 'matéria-prima', 'palete', 'paletes',
      'tecido', 'sucata',
    ],
  },
  {
    valor: 'ajudadas',
    nome: 'Ajudadas',
    href: '/ajudadas',
    suportaPesquisaUrl: false,
    palavrasChave: [
      'ajudada', 'ajudadas', 'ajuda', 'ajudar', 'voluntário', 'voluntária', 'voluntariado',
      'jeira', 'jeiras', 'mutirão', 'projeto',
    ],
  },
  {
    valor: 'forum',
    nome: 'Fórum',
    href: '/forum',
    suportaPesquisaUrl: true,
    palavrasChave: ['fórum', 'forum', 'pergunta', 'dúvida', 'conversa', 'discutir', 'opinião'],
  },
]

// Devolve as categorias cujo nome ou palavras-chave batem com o termo
// escrito — não é inteligência artificial, é correspondência de texto
// tolerante a plural/singular, masculino/feminino e pequenos erros de
// escrita (ver lib/pesquisa.ts), por isso mais do que uma categoria pode
// bater certo (ex: "composto" aparece no Roteiro de Materiais e no Mercado).
export function categorizarPesquisa(termo: string): CategoriaPesquisa[] {
  if (!termo.trim()) return []

  return CATEGORIAS_PESQUISA.filter((categoria) =>
    algumaPalavraCorresponde(termo, categoria.palavrasChave)
  )
}
