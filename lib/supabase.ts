import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Tipos base — expandir conforme o esquema em supabase/schema.sql
export type PontoMapa = {
  lat: number
  lng: number
}

export type Produtor = {
  id: string
  user_id: string
  nome: string
  nome_negocio: string | null
  descricao: string | null
  localidade: string | null
  concelho: string | null
  telefone: string | null
  email: string | null
  foto_url: string | null
  aprovado: boolean
  subscricao_ativa: boolean
  notificar_procura_sem_resultado?: boolean
  regiao?: PontoMapa[] | null
  cooperativa_nome?: string | null
  cooperativa_confirmada?: boolean | null
}

export type Categoria = {
  id: string
  nome: string
  slug: string
  tipo?: string | null
}

export type Produto = {
  id: string
  produtor_id: string | null
  user_id?: string | null
  segunda_mao?: boolean
  categoria_id: string | null
  titulo: string
  descricao: string | null
  preco: number | null
  meio_troca: string
  preco_boletos: number | null
  aceita_dinheiro: boolean
  aceita_boletos: boolean
  eh_doacao: boolean
  unidade: string
  quantidade_disponivel: number | null
  info_entrega: string | null
  encomenda_min_kg: number | null
  encomenda_max_kg: number | null
  encomenda_unidade: string | null
  visivel_consumidor: boolean
  visivel_negocio: boolean
  visivel_apenas_cooperativa?: boolean
  partilha_mundo?: boolean
  partilha_comunidades?: string[]
  frequencia_encomenda: string | null
  fotos: string[] | null
  ativo: boolean
  produtores?: Produtor
  perfis?: Perfil
  criado_em?: string
  // Linhas da relação produto_categorias, tal como vêm da base de dados.
  produto_categorias?: { categoria_id?: string; categorias?: Categoria | null }[] | null
  // Categorias associadas ao produto (via tabela produto_categorias).
  // Um produto pode ter uma ou várias categorias.
  categorias?: Categoria[]
}

export type Perfil = {
  user_id: string
  nome_exibicao: string
  tipo: string
  foto_url?: string | null
  localidade?: string | null
  telefone?: string | null
  website?: string | null
  cooperativa_nome?: string | null
  cooperativa_confirmada?: boolean | null
}

export type Notificacao = {
  id: string
  user_id: string
  tipo: string
  titulo: string
  mensagem: string | null
  link: string | null
  lida: boolean
  criado_em: string
}

export type Encomenda = {
  id: string
  produto_id: string
  produtor_id: string
  comprador_id: string
  quantidade: number
  mensagem: string | null
  estado: string
  metodo_pagamento: string | null
  criado_em: string
  atualizado_em: string
  produtos?: Produto
  produtores?: Produtor
  perfis?: Perfil
}

export type ForumCategoria = {
  id: string
  nome: string
  slug: string
  descricao: string | null
}

export type ForumTopico = {
  id: string
  autor_id: string
  categoria_id: string | null
  comunidade_id?: string | null
  titulo: string
  conteudo: string
  fixado: boolean
  criado_em: string
  anexo_url?: string | null
  anexo_nome?: string | null
  anexo_tipo?: string | null
  forum_categorias?: ForumCategoria
  perfis?: Perfil
  forum_respostas?: { count: number }[]
}

export type ForumResposta = {
  id: string
  topico_id: string
  autor_id: string
  conteudo: string
  criado_em: string
  anexo_url?: string | null
  anexo_nome?: string | null
  anexo_tipo?: string | null
  perfis?: Perfil
}

export type Mensagem = {
  id: string
  remetente_id: string
  destinatario_id: string
  conteudo: string
  lida: boolean
  criado_em: string
  anexo_url?: string | null
  anexo_nome?: string | null
  anexo_tipo?: string | null
  perfis?: Perfil
}

export type AvisoProduto = {
  id: string
  termo: string
  user_id: string
  estado: string
  marcado_disponivel_por: string | null
  marcado_disponivel_em: string | null
  criado_em: string
}

export type MaterialCircular = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  etapa: string
  tipo_oferta: string
  preco: number | null
  aceita_dinheiro: boolean
  aceita_boletos: boolean
  eh_doacao: boolean
  quantidade: number | null
  unidade: string
  descricao: string | null
  foto_url?: string | null
  fotos_urls?: string[] | null
  localidade: string | null
  regiao?: PontoMapa[] | null
  origem_id?: string | null
  variedade?: string | null
  epoca_plantio?: string | null
  ativo: boolean
  criado_em: string
  partilha_mundo?: boolean
  partilha_comunidades?: string[]
  perfis?: Perfil
}

export type TrocaCircular = {
  id: string
  material_id: string
  solicitante_id: string
  publicador_id: string
  quantidade: number | null
  metodo_pagamento: string
  custo?: number // boletos a pagar, fixado pelo servidor ao criar o pedido
  mensagem: string | null
  estado: string
  criado_em: string
  atualizado_em: string
  materiais_circulares?: MaterialCircular
  perfilSolicitante?: Perfil
  perfilPublicador?: Perfil
}

export type RespostaComentario = {
  id: string
  comentario_id: string
  autor_id: string
  conteudo: string
  criado_em: string
}

export type ComentarioProdutor = {
  id: string
  produtor_id: string
  user_id: string
  comentario: string
  criado_em: string
  atualizado_em: string
  perfis?: Perfil
  produtores?: Produtor
}

export type ComentarioUtilizador = {
  id: string
  autor_produtor_id: string
  utilizador_id: string
  comentario: string
  criado_em: string
  atualizado_em: string
  produtores?: Produtor
}

export type CarteiraBoletos = {
  user_id: string
  saldo: number
  atualizado_em: string
}

export type ServicoBoleto = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  descricao: string | null
  foto_url?: string | null
  fotos_urls?: string[] | null
  boletos_por_hora: number
  disponibilidade_horas: number
  disponibilidade_minutos: number
  disponibilidade_flexivel?: boolean
  origem?: string | null
  destino?: string | null
  data_viagem?: string | null
  hora_partida?: string | null
  hora_chegada?: string | null
  lugares_disponiveis?: number | null
  custo_a_dividir?: number | null
  ativo: boolean
  criado_em: string
  partilha_mundo?: boolean
  partilha_comunidades?: string[]
  perfis?: Perfil
}

export type Comunidade = {
  id: string
  nome: string
  descricao: string | null
  foto_url?: string | null
  criado_por: string
  codigo_convite: string
  criado_em: string
}

export type DisponibilidadeServico = {
  id: string
  servico_id: string
  dia_semana: number
  hora_inicio: string
  hora_fim: string
}

export type PedidoServico = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  descricao: string | null
  ativo: boolean
  criado_em: string
  perfis?: Perfil
}

export type PedidoBiblioteca = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  descricao: string | null
  ativo: boolean
  criado_em: string
  perfis?: Perfil
}

export type ItemBiblioteca = {
  id: string
  user_id: string
  titulo: string
  categoria: string
  descricao: string | null
  foto_url?: string | null
  fotos_urls?: string[] | null
  taxa_desgaste: number
  tipo_taxa: string
  disponivel: boolean
  criado_em: string
  partilha_mundo?: boolean
  partilha_comunidades?: string[]
  localidade?: string | null
  capacidade_pessoas?: number | null
  disponivel_de?: string | null
  disponivel_ate?: string | null
  perfis?: Perfil
}

export type EmprestimoBiblioteca = {
  id: string
  item_id: string
  dono_id: string
  requisitante_id: string
  data_inicio: string | null
  data_prevista_devolucao: string | null
  mensagem: string | null
  taxa_desgaste: number
  estado: string
  criado_em: string
  atualizado_em: string
  biblioteca_itens?: ItemBiblioteca
  perfilDono?: Perfil
  perfilRequisitante?: Perfil
}

export type TrocaBoleto = {
  id: string
  servico_id: string
  prestador_id: string
  solicitante_id: string
  horas: number
  custo?: number // boletos a pagar, fixado pelo servidor ao criar o pedido
  mensagem: string | null
  estado: string
  criado_em: string
  atualizado_em: string
  boletos_servicos?: ServicoBoleto
  perfilPrestador?: Perfil
  perfilSolicitante?: Perfil
}

export type PreferenciasNegocio = {
  user_id: string
  frequencia_preferida: string | null
  tamanho_tipico_kg: number | null
  tamanho_tipico_unidade: string | null
  observacoes: string | null
  atualizado_em: string
  categorias?: Categoria[]
}

export type ProjetoJeira = {
  id: string
  criado_por: string
  comunidade_id: string | null
  partilha_mundo?: boolean
  partilha_comunidades?: string[]
  visivel_apenas_cooperativa?: boolean
  titulo: string
  descricao: string | null
  ramo: string
  vagas: number
  prazo: string | null
  data_fim: string | null
  hora_inicio?: string | null
  hora_fim?: string | null
  localizacao: string | null
  regiao?: PontoMapa[] | null
  fotos_urls?: string[] | null
  estado: string
  criado_em: string
  perfis?: Perfil
  comunidades?: Comunidade
}

export type TarefaJeira = {
  id: string
  projeto_id: string
  titulo: string
  concluida: boolean
  criado_em: string
}

export type CandidaturaJeira = {
  id: string
  projeto_id: string
  user_id: string | null
  nome_convidado?: string | null
  email_convidado?: string | null
  mensagem: string | null
  estado: string
  criado_em: string
  perfis?: Perfil
  jeira_projetos?: ProjetoJeira
}
