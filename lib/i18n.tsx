'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Idioma = 'pt' | 'en'

const CHAVE_IDIOMA = 'eco-op-idioma'

type Traducoes = Record<string, { pt: string; en: string }>

/**
 * Dicionário de traduções. Cada chave é uma frase/rótulo usado na app;
 * o valor tem a versão em português e em inglês. Começámos por cobrir
 * o menu, a página inicial e o rodapé — o mecanismo (LocaleProvider +
 * useT) está pronto para se estender a qualquer outra página, bastando
 * acrescentar mais entradas aqui e usar t('chave') nesse sítio.
 */
const TRADUCOES: Traducoes = {
  // Menu / navegação
  'nav.mercado': { pt: 'Mercado', en: 'Marketplace' },
  'nav.verProdutos': { pt: 'Ver produtos', en: 'View products' },
  'nav.encomendasRecebidas': { pt: 'Encomendas recebidas', en: 'Received orders' },
  'nav.minhasEncomendas': { pt: 'As minhas encomendas', en: 'My orders' },
  'nav.meusProdutos': { pt: 'Os meus produtos', en: 'My products' },
  'nav.souProdutor': { pt: 'Sou Produtor', en: "I'm a Producer" },
  'nav.bancoServicos': { pt: 'Banco de Serviços', en: 'Service Bank' },
  'nav.biblioteca': { pt: 'Biblioteca de Coisas', en: 'Library of Things' },
  'nav.roteiro': { pt: 'Roteiro de Materiais', en: 'Materials Route' },
  'nav.forum': { pt: 'Fórum', en: 'Forum' },
  'nav.mensagens': { pt: 'Mensagens', en: 'Messages' },
  'nav.criarConta': { pt: 'Criar conta', en: 'Sign up' },
  'nav.entrar': { pt: 'Entrar', en: 'Log in' },
  'nav.meuPerfil': { pt: 'O meu perfil', en: 'My profile' },
  'nav.abrirMenu': { pt: 'Abrir menu', en: 'Open menu' },
  'nav.idioma': { pt: 'Idioma', en: 'Language' },

  // Bottom nav (mobile)
  'bottomnav.mercado': { pt: 'Mercado', en: 'Market' },
  'bottomnav.servicos': { pt: 'Serviços', en: 'Services' },
  'bottomnav.coisas': { pt: 'Coisas', en: 'Things' },
  'bottomnav.forum': { pt: 'Fórum', en: 'Forum' },
  'bottomnav.perfil': { pt: 'Perfil', en: 'Profile' },

  // Página inicial — hero
  'home.hero.titulo': { pt: 'A economia ao serviço da comunidade.', en: 'The economy at the service of the community.' },
  'home.hero.texto': {
    pt: 'A eCo.op junta, num só sítio, um mercado de produtos locais, a partilha de bens e serviços e — porque "nada se perde, tudo se transforma" — um roteiro para a contínua reciclagem de materiais: uma economia que reforça laços de apoio mútuo.',
    en: 'eCo.op brings together, in one place, a marketplace for local products, the sharing of goods and services, and — because "nothing is lost, everything is transformed" — a route for the continuous recycling of materials: an economy that strengthens bonds of mutual support.',
  },
  'home.hero.criarConta': { pt: 'Criar conta', en: 'Sign up' },
  'home.hero.venderAqui': { pt: 'Quero vender aqui', en: 'I want to sell here' },

  // Página inicial — secções
  'home.seccoes.titulo': { pt: 'Explora as secções', en: 'Explore the sections' },
  'home.seccoes.mercado.titulo': { pt: 'Mercado', en: 'Marketplace' },
  'home.seccoes.mercado.desc': {
    pt: 'Produtos locais diretamente de quem os produz — sem intermediários. Pagamentos em dinheiro ou boletos (ou doações).',
    en: 'Local products directly from those who produce them — no middlemen. Payments in cash or boletos (or donations).',
  },
  'home.seccoes.banco.titulo': { pt: 'Banco de Serviços', en: 'Service Bank' },
  'home.seccoes.banco.desc': {
    pt: 'Troca horas por boletos, ajudando e sendo ajudada/o por outros membros da comunidade.',
    en: 'Trade hours for boletos, helping and being helped by other community members.',
  },
  'home.seccoes.biblioteca.titulo': { pt: 'Biblioteca de Coisas', en: 'Library of Things' },
  'home.seccoes.biblioteca.desc': {
    pt: 'Empresta o que tens parado em casa, ou pede emprestado o que precisas por uns dias.',
    en: "Lend what's sitting unused at home, or borrow what you need for a few days.",
  },
  'home.seccoes.roteiro.titulo': { pt: 'Roteiro de Materiais', en: 'Materials Route' },
  'home.seccoes.roteiro.desc': {
    pt: 'Liga matérias-primas doadas ou a preços muito baixo a quem as transforma ou reaproveita os resíduos.',
    en: 'Connects donated or very low-cost raw materials to those who transform them or repurpose the waste.',
  },
  'home.forum.titulo': { pt: 'Fórum', en: 'Forum' },
  'home.forum.desc': {
    pt: 'Faz perguntas, partilha dicas e conversa com o resto da comunidade.',
    en: 'Ask questions, share tips, and chat with the rest of the community.',
  },

  // Rodapé
  'footer.explorar': { pt: 'Explorar', en: 'Explore' },
  'footer.comunidade': { pt: 'Comunidade', en: 'Community' },
  'footer.comoFunciona': { pt: 'Como funciona', en: 'How it works' },
  'footer.descricao': {
    pt: "Produtos locais, pela mão de quem produz — parte da rede de cooperativas integrais.",
    en: "Local products, by the hands of those who produce them — part of the integral cooperatives network.",
  },
  'footer.linha': {
    pt: 'eCo.op — produtos locais, pela mão de quem produz.',
    en: 'eCo.op — local products, by the hands of those who produce them.',
  },

  // Página inicial — "O que é a eCo.op"
  'home.about.titulo': { pt: 'O que é a eCo.op', en: 'What is eCo.op' },
  'home.about.p1': {
    pt: 'A eCo.op (Economia Cooperativa) é uma plataforma para comunidades que querem organizar-se de forma mais justa, dependendo cada vez menos dos mercados capitalistas e reforçando laços de proximidade, solidariedade e apoio mútuo. Permite comprar e vender sem intermediários, investir o nosso tempo a ajudar outras pessoas, emprestar e pedir emprestado, e dar um destino útil a materiais que de outra forma seriam desperdiçados.',
    en: 'eCo.op (Cooperative Economy) is a platform for communities that want to organize themselves more fairly, depending less and less on capitalist markets and strengthening bonds of proximity, solidarity, and mutual support. It allows buying and selling without middlemen, investing our time in helping others, lending and borrowing, and giving a useful purpose to materials that would otherwise be wasted.',
  },
  'home.about.p2': {
    pt: 'No Mercado, produtores locais publicam o que têm disponível — fruta, legumes, artesanato, o que for — e quem compra pode definir o meio de pagamento (dinheiro ou boletos), combinar diretamente a entrega e esclarecer outros detalhes. Não há intermediários nem comissões sobre as vendas. E também aceitamos doações!',
    en: 'In the Marketplace, local producers post what they have available — fruit, vegetables, crafts, anything — and buyers can choose the payment method (cash or boletos), arrange delivery directly, and clarify other details. There are no middlemen or sales commissions. And we also accept donations!',
  },
  'home.about.p3': {
    pt: 'O Banco de Serviços e a Biblioteca de Coisas funcionam com boletos (β), uma moeda comunitária própria desta plataforma: 1 hora de trabalho equivale a 10 β e cada conta nova começa com 100 β de oferta. Prestas um serviço ou emprestas algo, ganhas boletos; pedes ajuda ou pedes algo emprestado, gastas boletos. Os boletos também podem ser trocados por alguns produtos do Mercado: 1 β equivale a 1 €. Atenção: os boletos tendem a oxidar, perdendo 1% do seu valor a cada 24 horas parados para incentivar a troca em vez da acumulação. O saldo de cada conta pode ir até -10 boletos: na vida há momentos em que podemos contribuir menos para a comunidade, e em outros em que podemos construir mais.',
    en: 'The Service Bank and the Library of Things run on boletos (β), a community currency of this platform: 1 hour of work equals 10 β, and every new account starts with 100 β as a welcome gift. You provide a service or lend something, you earn boletos; you ask for help or borrow something, you spend boletos. Boletos can also be exchanged for some Marketplace products: 1 β equals €1. Note: boletos tend to "rust", losing 1% of their value every 24 hours left unused, to encourage exchange over hoarding. Each account balance can go down to -10 boletos: in life there are times we can contribute less to the community, and others when we can contribute more.',
  },
  'home.about.p4': {
    pt: 'O Roteiro de Materiais é o espaço da economia circular: alguém publica uma matéria-prima que sobrou ou não usa (doada ou vendida a baixo preço), outra pessoa transforma-a em algo novo, e o ciclo continua... Cada pessoa pode indicar de que material provém aquilo que está a publicar, traçando no mapa o percurso das coisas pelo nosso território.',
    en: 'The Materials Route is the circular economy space: someone posts a raw material that\'s left over or unused (donated or sold cheaply), someone else transforms it into something new, and the cycle continues... Each person can indicate which material their post came from, tracing on the map the journey of things across our territory.',
  },
  'home.about.p5': {
    pt: 'O Fórum é o espaço de conversa aberta da comunidade, onde os membros podem debater diversos tópicos, partilhando ideias, dicas e imagens.',
    en: 'The Forum is the community\'s open discussion space, where members can debate various topics, sharing ideas, tips, and images.',
  },
  'home.about.p6': {
    pt: 'Podes ainda enviar mensagens diretas a outros utilizadores, escolher que notificações queres receber, e decidir que secções da app queres ver no teu menu.',
    en: 'You can also send direct messages to other users, choose which notifications you want to receive, and decide which sections of the app you want to see in your menu.',
  },

  // Página inicial — T'inspirar
  'home.tinspirar.titulo': { pt: "A eCo.op é um projeto da T'inspirar", en: "eCo.op is a project by T'inspirar" },
  'home.tinspirar.p1': {
    pt: "A T'inspirar é uma cooperativa integral sediada em Tomar: uma organização sem fins lucrativos onde produtores e consumidores (prosumidores) se juntam numa única estrutura para atuar em vários setores ao mesmo tempo — consumo e produção, serviços, cultura e artesanato, habitação e construção, agricultura e educação. O seu propósito é colocar as pessoas e os ecossistemas (não o lucro) no centro da economia, promovendo modos de vida mais solidários, sustentáveis e gratificantes.",
    en: "T'inspirar is an integral cooperative based in Tomar, Portugal: a non-profit organization where producers and consumers (prosumers) join in a single structure to act in several sectors at once — consumption and production, services, culture and crafts, housing and construction, agriculture, and education. Its purpose is to put people and ecosystems (not profit) at the centre of the economy, promoting more supportive, sustainable, and fulfilling ways of life.",
  },
  'home.tinspirar.p2': {
    pt: "Ser um projeto da T'inspirar significa valorizar a nossa interdependência e contar com o apoio de pessoas com habilidades distintas, mas valores convergentes. Parte da tua mensalidade (5%) reverte diretamente para a cooperativa, ajudando a pagar despesas comuns e a alimentar um fundo comum, cujo destino é decidido democraticamente pelos cooperadores, em Assembleia Geral. Os restantes 95% destinam-se a remunerar as pessoas que desenvolvem esta app e que investem o seu tempo, dinheiro e energia noutros projetos de cooperação e autonomia comunitária.",
    en: "Being a T'inspirar project means valuing our interdependence and counting on the support of people with different skills but shared values. Part of your monthly fee (5%) goes directly to the cooperative, helping to cover shared expenses and feed a common fund, whose use is decided democratically by the cooperators at the General Assembly. The remaining 95% goes towards paying the people who develop this app and who invest their time, money, and energy in other cooperation and community autonomy projects.",
  },
  'home.tinspirar.p3': {
    pt: "A T'inspirar faz também parte da Rede de Cooperativas Integrais, um movimento de cooperativas portuguesas com princípios semelhantes — equidade, auto-gestão, democracia direta, economia circular e solidária — que se apoiam mutuamente e partilham conhecimento entre si.",
    en: "T'inspirar is also part of the Rede de Cooperativas Integrais (Integral Cooperatives Network), a movement of Portuguese cooperatives with similar principles — equity, self-management, direct democracy, circular and solidarity economy — who support each other and share knowledge.",
  },
  'home.tinspirar.p4': {
    pt: 'Para saber mais sobre este movimento, visita a',
    en: 'To learn more about this movement, visit the',
  },
  'home.tinspirar.linkTexto': { pt: 'Rede de Cooperativas Integrais', en: 'Rede de Cooperativas Integrais' },

  // Mercado — listagem
  'produtos.titulo': { pt: 'Produtos disponíveis', en: 'Available products' },
  'produtos.pedidos': { pt: 'Produtos pedidos', en: 'Requested products' },
  'produtos.pesquisar': { pt: 'Pesquisar', en: 'Search' },
  'produtos.pesquisarPlaceholder': { pt: 'Ex: mel, tomate, queijo...', en: 'E.g.: honey, tomato, cheese...' },
  'produtos.categoria': { pt: 'Categoria', en: 'Category' },
  'produtos.todasCategorias': { pt: 'Todas as categorias', en: 'All categories' },
  'produtos.localidade': { pt: 'Localidade', en: 'Location' },
  'produtos.localidadePlaceholder': { pt: 'Ex: Braga, Sintra...', en: 'E.g.: Braga, Sintra...' },
  'produtos.filtrar': { pt: 'Filtrar', en: 'Filter' },
  'produtos.limparFiltros': { pt: 'Limpar filtros', en: 'Clear filters' },
  'produtos.oferta': { pt: 'Oferta (grátis)', en: 'Free (donation)' },
  'produtos.precoCombinar': { pt: 'Preço a combinar', en: 'Price to be arranged' },
  'produtos.quantidadeDisponivel': { pt: 'Quantidade disponível', en: 'Available quantity' },
  'produtos.descricao': { pt: 'Descrição', en: 'Description' },
  'produtos.entregaRecolha': { pt: 'Entrega / recolha', en: 'Delivery / pickup' },
  'produtos.entregaCombinar': { pt: 'A combinar diretamente com o produtor.', en: 'To be arranged directly with the producer.' },
  'produtos.produtor': { pt: 'Produtor', en: 'Producer' },
  'produtos.verPerfil': { pt: 'Ver perfil e comentários', en: 'View profile and reviews' },
  'produtos.ligar': { pt: 'Ligar', en: 'Call' },
  'produtos.enviarEmail': { pt: 'Enviar email', en: 'Send email' },

  // Banco de Serviços
  'banco.titulo': { pt: 'Banco de Serviços', en: 'Service Bank' },
  'banco.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'banco.oferecerServico': { pt: 'Oferecer um serviço', en: 'Offer a service' },
  'banco.pedirServico': { pt: 'Pedir um serviço', en: 'Request a service' },
  'banco.tituloServico': { pt: 'Título do serviço', en: 'Service title' },
  'banco.categoria': { pt: 'Categoria', en: 'Category' },
  'banco.valor': { pt: 'Valor', en: 'Price' },
  'banco.porHoraFixo': { pt: 'β / hora (fixo)', en: 'β / hour (fixed)' },
  'banco.descricao': { pt: 'Descrição', en: 'Description' },
  'banco.fotoOpcional': { pt: 'Foto (opcional)', en: 'Photo (optional)' },
  'banco.aPublicar': { pt: 'A publicar...', en: 'Publishing...' },
  'banco.publicarServico': { pt: 'Publicar serviço', en: 'Publish service' },
  'banco.pesquisar': { pt: 'Pesquisar', en: 'Search' },
  'banco.todasCategorias': { pt: 'Todas as categorias', en: 'All categories' },
  'banco.disponiveis': { pt: 'Serviços disponíveis', en: 'Available services' },

  // Biblioteca de Coisas
  'bib.titulo': { pt: 'Biblioteca de Coisas', en: 'Library of Things' },
  'bib.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'bib.emprestarAlgo': { pt: 'Emprestar algo', en: 'Lend something' },
  'bib.pedirAlgo': { pt: 'Pedir algo', en: 'Request something' },
  'bib.tituloItem': { pt: 'Título do item', en: 'Item title' },
  'bib.categoria': { pt: 'Categoria', en: 'Category' },
  'bib.taxaDesgaste': { pt: 'Taxa de desgaste (boletos)', en: 'Wear fee (boletos)' },
  'bib.tipoTaxa': { pt: 'Tipo de taxa', en: 'Fee type' },
  'bib.valorTotalFixo': { pt: 'Valor total (fixo)', en: 'Total amount (fixed)' },
  'bib.porDia': { pt: 'Por dia', en: 'Per day' },
  'bib.porSemana': { pt: 'Por semana', en: 'Per week' },
  'bib.porMes': { pt: 'Por mês', en: 'Per month' },
  'bib.descricao': { pt: 'Descrição', en: 'Description' },
  'bib.fotoOpcional': { pt: 'Foto (opcional)', en: 'Photo (optional)' },
  'bib.aPublicar': { pt: 'A publicar...', en: 'Publishing...' },
  'bib.publicarItem': { pt: 'Publicar item', en: 'Publish item' },
  'bib.pesquisar': { pt: 'Pesquisar', en: 'Search' },
  'bib.todasCategorias': { pt: 'Todas as categorias', en: 'All categories' },
  'bib.disponiveis': { pt: 'Coisas disponíveis', en: 'Available things' },

  // Roteiro de Materiais
  'roteiro.titulo': { pt: 'Roteiro de Materiais', en: 'Materials Route' },
  'roteiro.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'roteiro.publicar': { pt: 'Publicar', en: 'Publish' },
  'roteiro.tituloItem': { pt: 'Título', en: 'Title' },
  'roteiro.etapaCadeia': { pt: 'Etapa da cadeia', en: 'Chain stage' },
  'roteiro.categoria': { pt: 'Categoria', en: 'Category' },
  'roteiro.vemDe': { pt: 'Este material vem de... (opcional)', en: 'This material comes from... (optional)' },
  'roteiro.descricao': { pt: 'Descrição', en: 'Description' },
  'roteiro.fotoOpcional': { pt: 'Foto (opcional)', en: 'Photo (optional)' },
  'roteiro.aPublicar': { pt: 'A publicar...', en: 'Publishing...' },
  'roteiro.disponiveis': { pt: 'Materiais disponíveis', en: 'Available materials' },
  'roteiro.pesquisar': { pt: 'Pesquisar', en: 'Search' },
  'roteiro.todasEtapas': { pt: 'Todas as etapas', en: 'All stages' },
  'roteiro.materiaPrima': { pt: 'Matéria-prima', en: 'Raw material' },
  'roteiro.materiaPrimaDesc': {
    pt: 'Materiais em bruto, sobras ou excedentes — doados ou vendidos a valores baixos.',
    en: 'Raw materials, leftovers, or surplus — donated or sold at low prices.',
  },
  'roteiro.transformacao': { pt: 'Transformação', en: 'Transformation' },
  'roteiro.transformacaoDesc': {
    pt: 'Quem transforma matérias-primas em algo novo (oficinas, artesãos, pequenas indústrias).',
    en: 'Those who transform raw materials into something new (workshops, craftspeople, small industries).',
  },
  'roteiro.reutilizacao': { pt: 'Reutilização de resíduos', en: 'Waste reuse' },
  'roteiro.reutilizacaoDesc': {
    pt: 'Resíduos ou sobras que podem voltar a entrar na cadeia como nova matéria-prima.',
    en: 'Waste or leftovers that can re-enter the chain as new raw material.',
  },

  // Fórum
  'forum.titulo': { pt: 'Fórum da comunidade', en: 'Community forum' },
  'forum.pesquisar': { pt: 'Pesquisar', en: 'Search' },
  'forum.categoria': { pt: 'Categoria', en: 'Category' },
  'forum.todasCategorias': { pt: 'Todas as categorias', en: 'All categories' },
  'forum.de': { pt: 'De', en: 'From' },
  'forum.ate': { pt: 'Até', en: 'To' },
  'forum.filtrar': { pt: 'Filtrar', en: 'Filter' },
  'forum.limparFiltros': { pt: 'Limpar filtros', en: 'Clear filters' },
  'forum.nenhumTopico': { pt: 'Nenhum tópico encontrado com estes filtros.', en: 'No topics found with these filters.' },
  'forum.aindaNaoHa': { pt: 'Ainda não há tópicos. Sê o primeiro a partilhar algo com a comunidade.', en: 'There are no topics yet. Be the first to share something with the community.' },
  'forum.criarTopico': { pt: 'Criar novo tópico', en: 'Create new topic' },
  'forum.fixado': { pt: 'Fixado', en: 'Pinned' },
  'forum.respostas': { pt: 'respostas', en: 'replies' },
  'forum.geral': { pt: 'Geral', en: 'General' },
  'forum.por': { pt: 'por', en: 'by' },
  'forum.utilizador': { pt: 'utilizador', en: 'user' },

  // Fórum — tópico aberto
  'forum.guardar': { pt: 'Guardar', en: 'Save' },
  'forum.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'forum.editarTopico': { pt: 'Editar tópico', en: 'Edit topic' },
  'forum.eliminarTopico': { pt: 'Eliminar tópico', en: 'Delete topic' },
  'forum.confirmarEliminarTopico': {
    pt: 'Tens a certeza que queres eliminar este tópico? Esta ação não pode ser desfeita.',
    en: 'Are you sure you want to delete this topic? This action cannot be undone.',
  },
  'forum.confirmarEliminarResposta': { pt: 'Tens a certeza que queres eliminar esta resposta?', en: 'Are you sure you want to delete this reply?' },
  'forum.respostasTitulo': { pt: 'Respostas', en: 'Replies' },
  'forum.editar': { pt: 'Editar', en: 'Edit' },
  'forum.eliminar': { pt: 'Eliminar', en: 'Delete' },
  'forum.semRespostas': { pt: 'Ainda sem respostas. Sê o primeiro a comentar.', en: 'No replies yet. Be the first to comment.' },
  'forum.responder': { pt: 'Responder', en: 'Reply' },
  'forum.aEnviar': { pt: 'A enviar...', en: 'Sending...' },
  'forum.escreveResposta': { pt: 'Escreve uma resposta antes de enviar.', en: 'Write a reply before sending.' },
  'forum.criarTituloPagina': { pt: 'Criar novo tópico', en: 'Create new topic' },
  'forum.precisaSessao': {
    pt: 'Precisas de ter sessão iniciada (como produtor ou consumidor registado) para publicar.',
    en: 'You need to be logged in (as a registered producer or consumer) to post.',
  },
  'forum.selecionarCategoria': { pt: 'Selecionar categoria', en: 'Select category' },
  'forum.tituloCampo': { pt: 'Título', en: 'Title' },
  'forum.mensagem': { pt: 'Mensagem', en: 'Message' },
  'forum.placeholderMensagem': {
    pt: 'Partilha a tua pergunta, dica ou experiência... (podes colar ou arrastar imagens diretamente para aqui)',
    en: 'Share your question, tip, or experience... (you can paste or drag images directly here)',
  },
  'forum.aPublicar': { pt: 'A publicar...', en: 'Publishing...' },
  'forum.publicarTopico': { pt: 'Publicar tópico', en: 'Publish topic' },

  // Mensagens
  'msg.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'msg.titulo': { pt: 'Mensagens', en: 'Messages' },
  'msg.subtitulo': { pt: 'As tuas conversas diretas com outros utilizadores da comunidade.', en: 'Your direct conversations with other community members.' },
  'msg.semConversas': {
    pt: 'Ainda não tens nenhuma conversa. Podes começar uma a partir do perfil de um produtor ou utilizador.',
    en: "You don't have any conversations yet. You can start one from a producer's or user's profile.",
  },
  'msg.novas': { pt: 'nova(s)', en: 'new' },
  'msg.conversaCom': { pt: 'Conversa com', en: 'Conversation with' },
  'msg.voltarMensagens': { pt: 'Voltar às mensagens', en: 'Back to messages' },
  'msg.aindaNaoHa': { pt: 'Ainda não há mensagens. Escreve a primeira!', en: 'No messages yet. Write the first one!' },
  'msg.placeholderMensagem': {
    pt: 'Escreve a tua mensagem... (podes colar ou arrastar imagens diretamente para aqui)',
    en: 'Write your message... (you can paste or drag images directly here)',
  },
  'msg.aEnviar': { pt: 'A enviar...', en: 'Sending...' },
  'msg.enviar': { pt: 'Enviar', en: 'Send' },

  // Perfil
  'perfil.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'perfil.titulo': { pt: 'O meu perfil', en: 'My profile' },
  'perfil.produtor': { pt: 'Produtor', en: 'Producer' },
  'perfil.consumidor': { pt: 'Consumidor', en: 'Consumer' },
  'perfil.editarPerfil': { pt: 'Editar perfil', en: 'Edit profile' },
  'perfil.preferenciasEncomenda': { pt: 'Preferências de encomenda', en: 'Order preferences' },
  'perfil.comentarios': { pt: 'Comentários', en: 'Reviews' },
  'perfil.preferenciasNotificacoes': { pt: 'Preferências de notificações', en: 'Notification preferences' },
  'perfil.seccoesVisiveis': { pt: 'Secções visíveis', en: 'Visible sections' },
  'perfil.cestoBoletos': { pt: 'Cesto de Boletos', en: 'Boletos Basket' },
  'perfil.boletos': { pt: 'boletos', en: 'boletos' },
  'perfil.verHistorico': { pt: 'Ver histórico de transações', en: 'View transaction history' },
  'perfil.outraConta': { pt: 'Queres entrar com outra conta?', en: 'Want to log in with another account?' },
  'perfil.mudarConta': { pt: 'Mudar de conta / Sair', en: 'Switch account / Log out' },

  // Minhas Encomendas
  'enc.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'enc.titulo': { pt: 'As minhas encomendas', en: 'My orders' },
  'enc.aindaNao': { pt: 'Ainda não fizeste nenhuma encomenda.', en: "You haven't placed any orders yet." },
  'enc.explorarProdutos': { pt: 'Explorar produtos', en: 'Explore products' },
  'enc.produto': { pt: 'Produto', en: 'Product' },
  'enc.pagamento': { pt: 'Pagamento', en: 'Payment' },
  'enc.boletos': { pt: 'Boletos', en: 'Boletos' },
  'enc.doacao': { pt: 'Doação', en: 'Donation' },
  'enc.dinheiro': { pt: 'Dinheiro', en: 'Cash' },
  'enc.de': { pt: 'De', en: 'From' },
  'enc.cancelarEncomenda': { pt: 'Cancelar encomenda', en: 'Cancel order' },
  'enc.aConfirmar': { pt: 'A confirmar...', en: 'Confirming...' },
  'enc.confirmarRececao': { pt: 'Confirmar que recebi', en: 'Confirm receipt' },
  'enc.pendente': { pt: 'Pendente', en: 'Pending' },
  'enc.confirmada': { pt: 'Confirmada', en: 'Confirmed' },
  'enc.entregue': { pt: 'Aguarda confirmação de entrega', en: 'Awaiting delivery confirmation' },
  'enc.concluida': { pt: 'Concluída', en: 'Completed' },
  'enc.cancelada': { pt: 'Cancelada', en: 'Cancelled' },

  // Painel de produtor
  'prod.painel': { pt: 'O meu painel', en: 'My dashboard' },
  'prod.notificacoes': { pt: 'Notificações', en: 'Notifications' },
  'prod.adicionarProduto': { pt: 'Adicionar novo produto', en: 'Add new product' },
  'prod.tituloProduto': { pt: 'Título', en: 'Title' },
  'prod.formasPagamento': { pt: 'Formas de pagamento aceites', en: 'Accepted payment methods' },
  'prod.dinheiro': { pt: 'Dinheiro (€)', en: 'Cash (€)' },
  'prod.boletosTaxa': { pt: 'Boletos (1€ = 1β)', en: 'Boletos (€1 = 1β)' },
  'prod.ehDoacao': { pt: 'É uma doação (grátis)', en: "It's a donation (free)" },
  'prod.preco': { pt: 'Preço (€ — igual em boletos, se aceites)', en: 'Price (€ — same in boletos, if accepted)' },
  'prod.quantidadeDisponivel': { pt: 'Quantidade disponível', en: 'Available quantity' },
  'prod.unidade': { pt: 'Unidade', en: 'Unit' },
  'prod.unidadeKg': { pt: 'kg', en: 'kg' },
  'prod.unidadeUnidade': { pt: 'unidade', en: 'unit' },
  'prod.unidadeLitro': { pt: 'litro', en: 'liter' },
  'prod.unidadeDuzia': { pt: 'dúzia', en: 'dozen' },
  'prod.unidadeCaixa': { pt: 'caixa', en: 'box' },
  'prod.volumeMin': { pt: 'Volume de encomenda mínimo', en: 'Minimum order volume' },
  'prod.volumeMax': { pt: 'Volume de encomenda máximo', en: 'Maximum order volume' },
  'prod.visivelPara': { pt: 'Visível para', en: 'Visible to' },
  'prod.consumidores': { pt: 'Consumidores', en: 'Consumers' },
  'prod.negocios': { pt: 'Negócios', en: 'Businesses' },
  'prod.frequenciaEsperada': { pt: 'Frequência esperada de encomenda', en: 'Expected order frequency' },
  'prod.naoEspecificada': { pt: 'Não especificada', en: 'Not specified' },
  'prod.pontual': { pt: 'Pontual (uma única vez)', en: 'One-off (single time)' },
  'prod.semanal': { pt: 'Semanal', en: 'Weekly' },
  'prod.quinzenal': { pt: 'Quinzenal', en: 'Biweekly' },
  'prod.mensal': { pt: 'Mensal', en: 'Monthly' },
  'prod.sazonal': { pt: 'Sazonal', en: 'Seasonal' },
  'prod.descricao': { pt: 'Descrição', en: 'Description' },
  'prod.categorias': { pt: 'Categorias', en: 'Categories' },
  'prod.semCategorias': { pt: 'Sem categorias disponíveis.', en: 'No categories available.' },
  'prod.infoEntrega': { pt: 'Informação de entrega / recolha', en: 'Delivery / pickup information' },
  'prod.fotosProduto': { pt: 'Fotos do produto', en: 'Product photos' },
  'prod.fotosSelecionadas': { pt: 'foto(s) selecionada(s)', en: 'photo(s) selected' },
  'prod.aPublicar': { pt: 'A publicar...', en: 'Publishing...' },
  'prod.publicarProduto': { pt: 'Publicar produto', en: 'Publish product' },
  'prod.meusProdutos': { pt: 'Os meus produtos', en: 'My products' },
  'prod.aindaNaoTens': { pt: 'Ainda não tens produtos publicados.', en: "You haven't published any products yet." },
  'prod.editar': { pt: 'Editar', en: 'Edit' },
  'prod.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'prod.regiaoAtuacao': { pt: 'Região de atuação', en: 'Service area' },
  'prod.aGuardar': { pt: 'A guardar...', en: 'Saving...' },
  'prod.guardarAlteracoes': { pt: 'Guardar alterações', en: 'Save changes' },
  'prod.ativo': { pt: 'Ativo', en: 'Active' },
  'prod.inativo': { pt: 'Inativo', en: 'Inactive' },
  'prod.eliminar': { pt: 'Eliminar', en: 'Delete' },
  'prod.confirmarEliminar': { pt: 'Tens a certeza que queres eliminar este produto?', en: 'Are you sure you want to delete this product?' },
  'prod.fotosAtuais': { pt: 'Fotos atuais', en: 'Current photos' },
  'prod.semFotos': { pt: 'Sem fotos.', en: 'No photos.' },
  'prod.removerFoto': { pt: 'Remover foto', en: 'Remove photo' },
  'prod.adicionarNovasFotos': { pt: 'Adicionar novas fotos', en: 'Add new photos' },
  'prod.disponiveis': { pt: 'disponíveis', en: 'available' },
  'prod.remover': { pt: 'Remover', en: 'Remove' },

  // Encomendas recebidas (produtor)
  'encp.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'encp.titulo': { pt: 'Encomendas recebidas', en: 'Received orders' },
  'encp.voltarPainel': { pt: 'Voltar ao painel', en: 'Back to dashboard' },
  'encp.filtrarPorEstado': { pt: 'Filtrar por estado', en: 'Filter by status' },
  'encp.todos': { pt: 'Todos', en: 'All' },
  'encp.pendente': { pt: 'Pendente', en: 'Pending' },
  'encp.confirmada': { pt: 'Confirmada', en: 'Confirmed' },
  'encp.entregue': { pt: 'Entregue', en: 'Delivered' },
  'encp.cancelada': { pt: 'Cancelada', en: 'Cancelled' },
  'encp.concluida': { pt: 'Concluída', en: 'Completed' },
  'encp.aguardaConfirmacao': { pt: 'Aguarda confirmação de entrega', en: 'Awaiting delivery confirmation' },
  'encp.aindaNao': { pt: 'Ainda não tens encomendas', en: "You don't have any orders yet" },
  'encp.comEsteEstado': { pt: 'com este estado', en: 'with this status' },
  'encp.produto': { pt: 'Produto', en: 'Product' },
  'encp.pagamento': { pt: 'Pagamento', en: 'Payment' },
  'encp.boletos': { pt: 'Boletos', en: 'Boletos' },
  'encp.doacao': { pt: 'Doação', en: 'Donation' },
  'encp.dinheiro': { pt: 'Dinheiro', en: 'Cash' },
  'encp.de': { pt: 'De', en: 'From' },
  'encp.utilizador': { pt: 'Utilizador', en: 'User' },
  'encp.confirmar': { pt: 'Confirmar', en: 'Confirm' },
  'encp.marcarEntregue': { pt: 'Marcar como entregue', en: 'Mark as delivered' },
  'encp.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'encp.aguardaClienteConfirmar': { pt: 'A aguardar confirmação de receção por parte do cliente.', en: 'Awaiting receipt confirmation from the customer.' },

  // Login
  'login.titulo': { pt: 'Entrar', en: 'Log in' },
  'login.subtitulo': { pt: 'Entra com a tua conta de consumidor ou de produtor.', en: 'Log in with your consumer or producer account.' },
  'login.email': { pt: 'Email', en: 'Email' },
  'login.palavraPasse': { pt: 'Palavra-passe', en: 'Password' },
  'login.aEntrar': { pt: 'A entrar...', en: 'Logging in...' },
  'login.aindaNaoTens': { pt: 'Ainda não tens conta?', en: "Don't have an account yet?" },
  'login.criarContaConsumidor': { pt: 'Criar conta de consumidor/negócio', en: 'Create consumer/business account' },
  'login.ou': { pt: 'ou', en: 'or' },
  'login.registarProdutor': { pt: 'registar como produtor', en: 'register as a producer' },

  // Registo (consumidor)
  'reg.criarConta': { pt: 'Criar conta', en: 'Create account' },
  'reg.subtitulo': {
    pt: 'Regista-te como visitante/consumidor para poderes participar no fórum. Se és produtor, usa o',
    en: 'Sign up as a visitor/consumer to be able to take part in the forum. If you are a producer, use the',
  },
  'reg.registoProdutor': { pt: 'registo de produtor', en: 'producer registration' },
  'reg.emVezDeste': { pt: 'em vez deste.', en: 'instead.' },
  'reg.nomeMostrar': { pt: 'Nome a mostrar no fórum', en: 'Name to show in the forum' },
  'reg.tipoConta': { pt: 'Tipo de conta', en: 'Account type' },
  'reg.consumidorTipo': { pt: 'Consumidor (compras pessoais)', en: 'Consumer (personal purchases)' },
  'reg.negocioTipo': { pt: 'Negócio (compras para revenda/restauração)', en: 'Business (purchases for resale/catering)' },
  'reg.email': { pt: 'Email', en: 'Email' },
  'reg.zonaInteresse': { pt: 'Zona de interesse (opcional)', en: 'Area of interest (optional)' },
  'reg.palavraPasse': { pt: 'Palavra-passe', en: 'Password' },
  'reg.fotoPerfil': { pt: 'Foto de perfil (opcional)', en: 'Profile photo (optional)' },
  'reg.aCriarConta': { pt: 'A criar conta...', en: 'Creating account...' },

  // Registo de Produtor
  'regp.titulo': { pt: 'Registar como produtor', en: 'Register as a producer' },
  'regp.subtitulo': {
    pt: 'Cria a tua conta para publicares os teus produtos. Após o registo, a tua conta passa por uma breve validação antes de ficar visível ao público.',
    en: 'Create your account to publish your products. After signing up, your account goes through a brief review before becoming publicly visible.',
  },
  'regp.nome': { pt: 'Nome', en: 'Name' },
  'regp.nomeNegocio': { pt: 'Nome do negócio (opcional)', en: 'Business name (optional)' },
  'regp.localidade': { pt: 'Localidade', en: 'Location' },
  'regp.regiaoAtuacao': { pt: 'Região de atuação (opcional)', en: 'Service area (optional)' },
  'regp.telefone': { pt: 'Telefone', en: 'Phone' },
  'regp.email': { pt: 'Email', en: 'Email' },
  'regp.palavraPasse': { pt: 'Palavra-passe', en: 'Password' },
  'regp.fotoPerfil': { pt: 'Foto de perfil (opcional)', en: 'Profile photo (optional)' },
  'regp.aCriarConta': { pt: 'A criar conta...', en: 'Creating account...' },
  'regp.criarContaProdutor': { pt: 'Criar conta de produtor', en: 'Create producer account' },

  // Biblioteca — detalhe do item
  'bibd.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'bibd.naoEncontrado': { pt: 'Item não encontrado.', en: 'Item not found.' },
  'bibd.por': { pt: 'Por', en: 'By' },
  'bibd.utilizador': { pt: 'Utilizador', en: 'User' },
  'bibd.porEmprestimo': { pt: '/ empréstimo', en: '/ loan' },
  'bibd.porDia': { pt: '/ dia', en: '/ day' },
  'bibd.porSemana': { pt: '/ semana', en: '/ week' },
  'bibd.porMes': { pt: '/ mês', en: '/ month' },
  'bibd.taxaDesgaste': { pt: '(taxa de desgaste)', en: '(wear fee)' },
  'bibd.gratis': { pt: 'Grátis', en: 'Free' },
  'bibd.proprioItem': { pt: 'Este é o teu próprio item.', en: 'This is your own item.' },
  'bibd.naoDisponivel': { pt: 'Este item não está disponível de momento.', en: 'This item is not currently available.' },
  'bibd.pedidoEnviado': {
    pt: 'Pedido enviado! Vais ser notificado quando o responsável responder.',
    en: "Request sent! You'll be notified when the owner responds.",
  },
  'bibd.pedirEmprestado': { pt: 'Pedir emprestado', en: 'Request to borrow' },
  'bibd.dataInicio': { pt: 'Data de início', en: 'Start date' },
  'bibd.dataDevolucao': { pt: 'Data prevista de devolução', en: 'Expected return date' },
  'bibd.dataDevolucaoOpcional': { pt: 'Data prevista de devolução (opcional)', en: 'Expected return date (optional)' },
  'bibd.custo': { pt: 'Custo', en: 'Cost' },
  'bibd.taxaPagaAoAceitar': { pt: '(taxa de desgaste, paga ao aceitares o empréstimo)', en: '(wear fee, paid when you accept the loan)' },
  'bibd.mensagemOpcional': { pt: 'Mensagem (opcional)', en: 'Message (optional)' },
  'bibd.placeholderMensagem': { pt: 'Ex: para que precisas, quando podes ir buscar...', en: "E.g.: what you need it for, when you can pick it up..." },
  'bibd.aEnviar': { pt: 'A enviar...', en: 'Sending...' },

  // Biblioteca — Os meus itens
  'bibmi.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'bibmi.titulo': { pt: 'Os meus itens', en: 'My items' },
  'bibmi.voltar': { pt: 'Voltar à Biblioteca de Coisas', en: 'Back to Library of Things' },
  'bibmi.aindaNao': { pt: 'Ainda não publicaste nenhum item.', en: "You haven't published any items yet." },
  'bibmi.gratis': { pt: 'Grátis', en: 'Free' },
  'bibmi.disponivel': { pt: 'Disponível', en: 'Available' },
  'bibmi.indisponivel': { pt: 'Indisponível', en: 'Unavailable' },
  'bibmi.editar': { pt: 'Editar', en: 'Edit' },
  'bibmi.emprestimo': { pt: 'empréstimo', en: 'loan' },

  // Biblioteca — Empréstimos
  'bibe.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'bibe.titulo': { pt: 'Os meus empréstimos', en: 'My loans' },
  'bibe.voltar': { pt: 'Voltar à Biblioteca de Coisas', en: 'Back to Library of Things' },
  'bibe.pedidosRecebidos': { pt: 'Pedidos recebidos (és o responsável)', en: "Received requests (you're the owner)" },
  'bibe.aindaNaoRecebeste': { pt: 'Ainda não recebeste nenhum pedido.', en: "You haven't received any requests yet." },
  'bibe.de': { pt: 'De', en: 'From' },
  'bibe.utilizador': { pt: 'Utilizador', en: 'User' },
  'bibe.devolucaoPrevista': { pt: 'Devolução prevista', en: 'Expected return' },
  'bibe.aceitar': { pt: 'Aceitar', en: 'Accept' },
  'bibe.recusar': { pt: 'Recusar', en: 'Decline' },
  'bibe.marcarEntregue': { pt: 'Marcar como entregue', en: 'Mark as delivered' },
  'bibe.aguardaRececao': { pt: 'A aguardar confirmação de receção por parte de quem pediu.', en: "Awaiting receipt confirmation from the borrower." },
  'bibe.marcarDevolvido': { pt: 'Marcar como devolvido', en: 'Mark as returned' },
  'bibe.pedidosFeitos': { pt: 'Pedidos que fizeste', en: 'Requests you made' },
  'bibe.aindaNaoPediste': { pt: 'Ainda não pediste nenhum item emprestado.', en: "You haven't requested to borrow any item yet." },
  'bibe.confirmarRecebi': { pt: 'Confirmar que recebi o item', en: 'Confirm I received the item' },
  'bibe.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'bibe.pendente': { pt: 'Pendente', en: 'Pending' },
  'bibe.aceite': { pt: 'Aceite', en: 'Accepted' },
  'bibe.aguardaConfirmacao': { pt: 'Aguarda confirmação de entrega', en: 'Awaiting delivery confirmation' },
  'bibe.emprestado': { pt: 'Emprestado', en: 'On loan' },
  'bibe.devolvido': { pt: 'Devolvido', en: 'Returned' },
  'bibe.cancelada': { pt: 'Cancelada', en: 'Cancelled' },

  // Banco de Serviços — detalhe
  'bsd.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'bsd.naoEncontrado': { pt: 'Serviço não encontrado.', en: 'Service not found.' },
  'bsd.por': { pt: 'Por', en: 'By' },
  'bsd.utilizador': { pt: 'Utilizador', en: 'User' },
  'bsd.disponibilidadeTotal': { pt: 'Disponibilidade total', en: 'Total availability' },
  'bsd.semanaAbrev': { pt: '/ semana', en: '/ week' },
  'bsd.horarioDisponivel': { pt: 'Horário disponível', en: 'Available schedule' },
  'bsd.proprioServico': { pt: 'Este é o teu próprio serviço.', en: 'This is your own service.' },
  'bsd.pedidoEnviado': {
    pt: 'Pedido enviado! Vais ser notificado quando o prestador responder.',
    en: "Request sent! You'll be notified when the provider responds.",
  },
  'bsd.pedirServico': { pt: 'Pedir este serviço', en: 'Request this service' },
  'bsd.quantasHoras': { pt: 'Quantas horas precisas?', en: 'How many hours do you need?' },
  'bsd.custoTotal': { pt: 'Custo total', en: 'Total cost' },
  'bsd.mensagemOpcional': { pt: 'Mensagem (opcional)', en: 'Message (optional)' },
  'bsd.placeholderMensagem': { pt: 'Ex: disponibilidade, detalhes do pedido...', en: 'E.g.: availability, request details...' },
  'bsd.aEnviar': { pt: 'A enviar...', en: 'Sending...' },
  'bsd.pedirTroca': { pt: 'Pedir troca', en: 'Request exchange' },
  'bsd.domingo': { pt: 'Domingo', en: 'Sunday' },
  'bsd.segunda': { pt: 'Segunda', en: 'Monday' },
  'bsd.terca': { pt: 'Terça', en: 'Tuesday' },
  'bsd.quarta': { pt: 'Quarta', en: 'Wednesday' },
  'bsd.quinta': { pt: 'Quinta', en: 'Thursday' },
  'bsd.sexta': { pt: 'Sexta', en: 'Friday' },
  'bsd.sabado': { pt: 'Sábado', en: 'Saturday' },
  'bsd.porHora': { pt: '/ hora', en: '/ hour' },

  // Banco de Serviços — trocas
  'bst.aCarregar': { pt: 'A carregar...', en: 'Loading...' },
  'bst.titulo': { pt: 'As minhas trocas', en: 'My exchanges' },
  'bst.voltar': { pt: 'Voltar ao Banco de Serviços', en: 'Back to Service Bank' },
  'bst.pedidosRecebidos': { pt: 'Pedidos recebidos (és o prestador)', en: "Received requests (you're the provider)" },
  'bst.aindaNaoRecebeste': { pt: 'Ainda não recebeste nenhum pedido.', en: "You haven't received any requests yet." },
  'bst.de': { pt: 'De', en: 'From' },
  'bst.utilizador': { pt: 'Utilizador', en: 'User' },
  'bst.aceitar': { pt: 'Aceitar', en: 'Accept' },
  'bst.recusar': { pt: 'Recusar', en: 'Decline' },
  'bst.marcarConcluida': { pt: 'Marcar como concluída', en: 'Mark as completed' },
  'bst.aguardaRececao': { pt: 'A aguardar confirmação de receção por parte de quem pediu.', en: 'Awaiting receipt confirmation from the requester.' },
  'bst.pedidosFeitos': { pt: 'Pedidos que fizeste', en: 'Requests you made' },
  'bst.aindaNaoPediste': { pt: 'Ainda não pediste nenhuma troca.', en: "You haven't requested any exchange yet." },
  'bst.confirmarRecebi': { pt: 'Confirmar que recebi o serviço', en: 'Confirm I received the service' },
  'bst.cancelar': { pt: 'Cancelar', en: 'Cancel' },
  'bst.pendente': { pt: 'Pendente', en: 'Pending' },
  'bst.aceite': { pt: 'Aceite', en: 'Accepted' },
  'bst.aguardaConfirmacao': { pt: 'Aguarda confirmação', en: 'Awaiting confirmation' },
  'bst.concluida': { pt: 'Concluída', en: 'Completed' },
  'bst.cancelada': { pt: 'Cancelada', en: 'Cancelled' },
}

type LocaleContextType = {
  idioma: Idioma
  setIdioma: (idioma: Idioma) => void
  t: (chave: string) => string
}

const LocaleContext = createContext<LocaleContextType>({
  idioma: 'pt',
  setIdioma: () => {},
  t: (chave) => chave,
})

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdiomaState] = useState<Idioma>('pt')

  useEffect(() => {
    const guardado = window.localStorage.getItem(CHAVE_IDIOMA)
    if (guardado === 'pt' || guardado === 'en') {
      setIdiomaState(guardado)
    }
  }, [])

  function setIdioma(novoIdioma: Idioma) {
    setIdiomaState(novoIdioma)
    window.localStorage.setItem(CHAVE_IDIOMA, novoIdioma)
  }

  function t(chave: string): string {
    const entrada = TRADUCOES[chave]
    if (!entrada) return chave
    return entrada[idioma]
  }

  return <LocaleContext.Provider value={{ idioma, setIdioma, t }}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext)
}
