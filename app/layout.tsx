import type { Metadata, Viewport } from 'next'
import { Fraunces, Inter } from 'next/font/google'

import './globals.css'
import NavMenu from '@/components/NavMenu'
import RegistoServiceWorker from '@/components/RegistoServiceWorker'
import AvisoAtivarPush from '@/components/AvisoAtivarPush'
import BotaoVoltar from '@/components/BotaoVoltar'
import RodapeApp from '@/components/RodapeApp'
import ChatbotAjuda from '@/components/ChatbotAjuda'
import { LocaleProvider } from '@/lib/i18n'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-titulos',
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-corpo',
  display: 'swap',
})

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
  themeColor: '#333a1f',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt" suppressHydrationWarning className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        <LocaleProvider>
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
          <RodapeApp />
          <ChatbotAjuda />
        </LocaleProvider>
      </body>
    </html>
  )
}
