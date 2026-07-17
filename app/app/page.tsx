const SECCOES = [
  {
    href: '/produtos',
    titulo: 'Mercado',
    descricao: 'Produtos locais diretamente de quem os produz – sem intermediários. Pagamentos em dinheiro ou boletos (ou doações).',
  },
  {
    href: '/banco-servicos',
    titulo: 'Banco de Serviços',
    descricao: 'Troca horas por boletos, ajudando e sendo ajudada/o por outros membros da comunidade.',
  },
  {
    href: '/biblioteca',
    titulo: 'Biblioteca de Coisas',
    descricao: 'Empresta o que tens parado em casa, ou pede emprestado o que precisas por uns dias.',
  },
  {
    href: '/cadeia-circular',
    titulo: 'Roteiro de Materiais',
    descricao: 'Liga matérias-primas doadas ou a preços muito baixos a quem as transforma ou reaproveita os resíduos.',
  },
  {
    href: '/forum',
    titulo: 'Fórum',
    descricao: 'Faz perguntas, partilha dicas e conversa com o resto da comunidade.',
  },
]

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <h1>A economia ao serviço da comunidade.</h1>
        <p>
          A eCo.op junta, num só sítio, um mercado de produtos locais, a partilha de bens e
          serviços e — porque "nada se perde, tudo se transforma" — um roteiro para a contínua
          reciclagem de materiais: uma economia que reforça laços de apoio mútuo.
        </p>
        <div className="cta-group">
          <a className="btn btn-primary" href="/registo">Criar conta</a>
          <a
            className="btn btn-secondary"
            href="/produtor/registo"
            style={{ color: 'var(--terra)', borderColor: 'var(--terra)' }}
          >
            Quero vender aqui
          </a>
        </div>
      </section>

      <section className="how-it-works">
        <h2>Explora as secções</h2>
        <div className="secoes-grid">
          {SECCOES.map((secao) => (
            <a key={secao.href} href={secao.href} className="secao-card">
              <h3>{secao.titulo}</h3>
              <p>{secao.descricao}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="about">
        <h2>O que é a eCo.op</h2>
        <p>
          A eCo.op (Economia Cooperativa) é uma plataforma para comunidades que querem organizar-se
          de forma mais justa, dependendo cada vez menos dos mercados capitalistas e reforçando laços
          de proximidade, solidariedade e apoio mútuo. Permite comprar e vender sem intermediários,
          investir o nosso tempo a ajudar outras pessoas, emprestar e pedir emprestado, e dar um
          destino útil a materiais que de outra forma seriam desperdiçados.
        </p>
        <p>
          No <strong>Mercado</strong>, produtores locais publicam o que têm disponível — fruta, legumes,
          artesanato, o que for — e quem compra pode definir o meio de pagamento (dinheiro ou boletos),
          combinar diretamente a entrega e esclarecer outros detalhes. Não há intermediários nem
          comissões sobre as vendas. E também aceitamos doações!
        </p>
        <p>
          O <strong>Banco de Serviços</strong> e a <strong>Biblioteca de Coisas</strong> funcionam com
          <strong> boletos (β)</strong>, uma moeda comunitária própria desta plataforma: 1 hora de
          trabalho equivale a 10 β e cada conta nova começa com 100 β de oferta. Prestas um serviço ou
          emprestas algo, ganhas boletos; pedes ajuda ou pedes algo emprestado, gastas boletos. Os
          boletos também podem ser trocados por alguns produtos do Mercado: 1 β equivale a 1 €.
          Atenção: os boletos tendem a oxidar, perdendo 1% do seu valor a cada 24 horas parados para
          incentivar a troca em vez da acumulação. O saldo de cada conta pode ir até -10 boletos: na
          vida há momentos em que podemos contribuir menos para a comunidade, e em outros em que
          podemos construir mais.
        </p>
        <p>
          O <strong>Roteiro de Materiais</strong> é o espaço da economia circular: alguém publica uma
          matéria-prima que sobrou ou não usa (doada ou vendida a baixo preço), outra pessoa
          transforma-a em algo novo, e o ciclo continua... Cada pessoa pode indicar de que material
          provém aquilo que está a publicar, traçando no mapa o percurso das coisas pelo nosso
          território.
        </p>
        <p>
          O <strong>Fórum</strong> é o espaço de conversa aberta da comunidade, onde os membros podem
          debater diversos tópicos, partilhando ideias, dicas e imagens.
        </p>
        <p>
          Podes ainda enviar mensagens diretas a outros utilizadores, escolher que notificações queres
          receber, e decidir que secções da app queres ver no teu menu.
        </p>
      </section>

      <section className="about">
        <h2>A eCo.op é um projeto da T'inspirar</h2>
        <p>
          A T'inspirar é uma cooperativa integral sediada em Tomar: uma organização sem fins lucrativos
          onde produtores e consumidores (prosumidores) se juntam numa única estrutura para atuar em
          vários setores ao mesmo tempo — consumo e produção, serviços, cultura e artesanato, habitação
          e construção, agricultura e educação. O seu propósito é colocar as pessoas e os ecossistemas
          (não o lucro) no centro da economia, promovendo modos de vida mais solidários, sustentáveis
          e gratificantes.
        </p>
        <p>
          Ser um projeto da T'inspirar significa valorizar a nossa interdependência e contar com o
          apoio de pessoas com habilidades distintas, mas valores convergentes. Parte da tua
          mensalidade (5%) reverte diretamente para a cooperativa, ajudando a pagar despesas comuns e a
          alimentar um fundo comum, cujo destino é decidido democraticamente pelos cooperadores, em
          Assembleia Geral. Os restantes 95% destinam-se a remunerar as pessoas que desenvolvem esta
          app e que investem o seu tempo, dinheiro e energia noutros projetos de cooperação e autonomia
          comunitária.
        </p>
        <p>
          A T'inspirar faz também parte da <strong>Rede de Cooperativas Integrais</strong>, um movimento
          de cooperativas portuguesas com princípios semelhantes — equidade, auto-gestão, democracia
          direta, economia circular e solidária — que se apoiam mutuamente e partilham conhecimento
          entre si.
        </p>
        <p>
          Para saber mais sobre este movimento, visita a{' '}
          <a href="https://redecoopintegral.org" target="_blank" rel="noopener noreferrer">Rede de Cooperativas Integrais</a>.
        </p>
      </section>
    </>
  )
}
