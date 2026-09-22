'use client'

import { useState, useRef, useEffect } from 'react'
import { useLocale } from '@/lib/i18n'

type Mensagem = { autor: 'bot' | 'utilizador'; texto: string }

type Topico = {
  chavesPt: string[]
  chavesEn: string[]
  respostaPt: string
  respostaEn: string
}

const TOPICOS: Topico[] = [
  {
    chavesPt: ['vender', 'produtor', 'publicar produto'],
    chavesEn: ['sell', 'producer', 'publish product'],
    respostaPt: 'Para venderes os teus produtos, regista-te como produtor em "Sou Produtor" (no cabeçalho) e depois publica produtos a partir do teu Painel.',
    respostaEn: 'To sell your products, sign up as a producer via "I\'m a Producer" (in the header), then publish products from your Dashboard.',
  },
  {
    chavesPt: ['comprar', 'encomendar', 'encomenda'],
    chavesEn: ['buy', 'order', 'purchase'],
    respostaPt: 'Para comprares, vai ao Mercado, escolhe um produto e clica em "Pedir encomenda". O produtor entra em contacto contigo para combinar entrega e pagamento.',
    respostaEn: 'To buy, go to the Marketplace, choose a product and click "Place order request". The producer will contact you to arrange delivery and payment.',
  },
  {
    chavesPt: ['boleto', 'moeda', 'saldo'],
    chavesEn: ['boleto', 'currency', 'balance'],
    respostaPt: 'Os boletos (β) são a moeda comunitária da eCo.op: 1 hora de trabalho = 10β, e cada conta nova começa com 100β. Vês o teu saldo em Perfil.',
    respostaEn: 'Boletos (β) are eCo.op\'s community currency: 1 hour of work = 10β, and every new account starts with 100β. See your balance in Profile.',
  },
  {
    chavesPt: ['servico', 'serviço', 'ajuda'],
    chavesEn: ['service', 'help offer'],
    respostaPt: 'No Banco de Serviços podes oferecer ou pedir ajuda a troco de boletos — desde cuidar de crianças a aulas de informática.',
    respostaEn: 'In the Service Bank you can offer or request help in exchange for boletos — from childcare to computer lessons.',
  },
  {
    chavesPt: ['emprestar', 'empréstimo', 'biblioteca'],
    chavesEn: ['lend', 'borrow', 'library'],
    respostaPt: 'Na Biblioteca de Coisas podes emprestar objetos que tens parados em casa, ou pedir emprestado o que precisares por uns dias.',
    respostaEn: 'In the Library of Things you can lend items sitting unused at home, or borrow what you need for a few days.',
  },
  {
    chavesPt: ['reciclagem', 'material', 'roteiro'],
    chavesEn: ['recycling', 'material', 'route'],
    respostaPt: 'O Roteiro de Materiais liga matérias-primas doadas ou baratas a quem as transforma — parte da economia circular da eCo.op.',
    respostaEn: 'The Materials Route connects donated or cheap raw materials to those who transform them — part of eCo.op\'s circular economy.',
  },
  {
    chavesPt: ['notificaç', 'aviso', 'email', 'push'],
    chavesEn: ['notification', 'alert', 'email', 'push'],
    respostaPt: 'Podes escolher exatamente o que queres ser avisado (e por email e/ou push) em Perfil → Preferências de notificações.',
    respostaEn: 'You can choose exactly what you want to be notified about (by email and/or push) in Profile → Notification preferences.',
  },
  {
    chavesPt: ['convite', 'registar', 'conta nova'],
    chavesEn: ['invite', 'sign up', 'new account'],
    respostaPt: 'Nesta fase de testes, só é possível criar conta com um código de convite. Se já tens conta, gera um em Perfil → Convites.',
    respostaEn: "During this testing phase, an account can only be created with an invite code. If you already have an account, generate one in Profile → Invites.",
  },
  {
    chavesPt: ['cooperativa'],
    chavesEn: ['cooperative'],
    respostaPt: 'Podes identificar-te como membro de uma cooperativa em Editar Perfil. Um administrador confirma o pedido — acompanha o estado em Perfil → A minha cooperativa.',
    respostaEn: 'You can identify as a cooperative member in Edit Profile. An administrator confirms the request — track the status in Profile → My cooperative.',
  },
  {
    chavesPt: ['idioma', 'língua', 'inglês', 'english'],
    chavesEn: ['language'],
    respostaPt: "Podes mudar entre português e inglês no seletor \"PT · EN\", no fundo da página ou no menu.",
    respostaEn: 'You can switch between Portuguese and English using the "PT · EN" selector, at the bottom of the page or in the menu.',
  },
  {
    chavesPt: ['perfil', 'editar conta', 'foto'],
    chavesEn: ['profile', 'edit account', 'photo'],
    respostaPt: 'Para editares o teu nome, foto ou região, vai a Perfil → Editar perfil.',
    respostaEn: 'To edit your name, photo, or area, go to Profile → Edit profile.',
  },
  {
    chavesPt: ['mensagem', 'contactar', 'falar com'],
    chavesEn: ['message', 'contact', 'talk to'],
    respostaPt: 'Podes enviar mensagens diretas a outros utilizadores a partir do perfil deles, ou em Mensagens no menu.',
    respostaEn: 'You can send direct messages to other users from their profile, or via Messages in the menu.',
  },
]

export default function ChatbotAjuda() {
  const { t, idioma } = useLocale()
  const [aberto, setAberto] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [entrada, setEntrada] = useState('')
  const fimRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens])

  function responderA(pergunta: string): string {
    const normalizada = pergunta.toLowerCase()
    for (const topico of TOPICOS) {
      const chaves = idioma === 'en' ? topico.chavesEn : topico.chavesPt
      if (chaves.some((chave) => normalizada.includes(chave))) {
        return idioma === 'en' ? topico.respostaEn : topico.respostaPt
      }
    }
    return t('chat.naoEntendi')
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    const pergunta = entrada.trim()
    if (!pergunta) return

    const resposta = responderA(pergunta)
    setMensagens((m) => [...m, { autor: 'utilizador', texto: pergunta }, { autor: 'bot', texto: resposta }])
    setEntrada('')
  }

  return (
    <>
      <button
        type="button"
        onClick={() =>
          setAberto((a) => {
            const proximo = !a
            if (proximo) {
              setMensagens((atual) =>
                atual.length === 0 ? [{ autor: 'bot', texto: t('chat.boasVindas') }] : atual
              )
            }
            return proximo
          })
        }
        aria-label={t('chat.abrir')}
        style={{
          position: 'fixed',
          bottom: '1.2rem',
          right: '1.2rem',
          width: '3.4rem',
          height: '3.4rem',
          borderRadius: '50%',
          background: 'var(--verde-escuro)',
          color: 'white',
          border: 'none',
          fontSize: '1.4rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
          cursor: 'pointer',
          zIndex: 9999,
        }}
      >
        {aberto ? '✕' : '💬'}
      </button>

      {aberto && (
        <div
          style={{
            position: 'fixed',
            bottom: '5.2rem',
            right: '1.2rem',
            width: 'min(22rem, calc(100vw - 2.4rem))',
            maxHeight: '65vh',
            background: 'white',
            border: '1px solid var(--borda)',
            borderRadius: '0.75rem',
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 9999,
            overflow: 'hidden',
          }}
        >
          <div style={{ background: 'var(--verde-escuro)', color: 'white', padding: '0.75rem 1rem', fontWeight: 700 }}>
            {t('chat.titulo')}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {mensagens.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.autor === 'bot' ? 'flex-start' : 'flex-end',
                  background: m.autor === 'bot' ? 'var(--creme)' : 'var(--verde-oliva)',
                  color: m.autor === 'bot' ? 'inherit' : 'white',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '0.75rem',
                  maxWidth: '85%',
                  fontSize: '0.9rem',
                }}
              >
                {m.texto}
              </div>
            ))}
            <div ref={fimRef} />
          </div>

          <form onSubmit={enviar} style={{ display: 'flex', borderTop: '1px solid var(--borda)' }}>
            <input
              type="text"
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              placeholder={t('chat.placeholder')}
              style={{ flex: 1, border: 'none', padding: '0.6rem 0.75rem', fontSize: '0.9rem' }}
            />
            <button type="submit" style={{ border: 'none', background: 'none', padding: '0 0.75rem', cursor: 'pointer', fontSize: '1.1rem' }}>
              ➤
            </button>
          </form>
        </div>
      )}
    </>
  )
}
