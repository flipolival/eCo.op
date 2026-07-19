import type { Metadata, Viewport } from 'next'

import './globals.css'
import NavMenu from '@/components/NavMenu'
import RegistoServiceWorker from '@/components/RegistoServiceWorker'
import AvisoAtivarPush from '@/components/AvisoAtivarPush'
import BotaoVoltar from '@/components/BotaoVoltar'

export const metadata: Metadata = {
  title: 'eCo.op — produtos locais, pela mão de quem produz',
  description: 'Plataforma que liga produtores e consumidores da região.',
  manifest: '/manifest.json',
  icons: {
    icon: '/logo.svg',
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'eCo.op',
  },
}

export const viewport: Viewport = {
  themeColor: '#2f3d24',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" suppressHydrationWarning >
      <body>
        <RegistoServiceWorker />
        <header className="site-header">
          <a href="/" className="logo" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', alignSelf: 'center' }}>
            <img src="/logo.svg" alt="Logo eCo.op" style={{ height: '4.5rem', width: 'auto' }} />
            <span style={{ lineHeight: 1.15, textAlign: 'center' }}>
              <span style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700 }}>eCo.op</span>
              <span style={{ display: 'block', fontSize: '0.95rem' }}>Economia Cooperativa</span>
            </span>
          </a>
          <NavMenu />
        </header>
        <AvisoAtivarPush />
        <main>
          <BotaoVoltar />
          {children}
        </main>
        <footer className="site-footer">
          <div className="site-footer-colunas">
            <div>
              <strong>eCo.op</strong>
              <p>Produtos locais, pela mão de quem produz — parte da rede de cooperativas integrais.</p>
            </div>
            <div>
              <strong>Explorar</strong>
              <a href="/produtos">Mercado</a>
              <a href="/banco-servicos">Banco de Serviços</a>
              <a href="/biblioteca">Biblioteca de Coisas</a>
              <a href="/cadeia-circular">Roteiro de Materiais</a>
            </div>
            <div>
              <strong>Comunidade</strong>
              <a href="/forum">Fórum</a>
              <a href="/#como-funciona">Como funciona</a>
              <a href="https://tinspirar.org" target="_blank" rel="noopener noreferrer">T'inspirar</a>
            </div>
          </div>
          <p className="site-footer-linha">eCo.op — produtos locais, pela mão de quem produz.</p>
        </footer>
      </body>
    </html>
  )
}
