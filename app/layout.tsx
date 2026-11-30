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
import Link from 'next/link'
import Image from 'next/image'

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
  title: 'eCo.op — Uma economia ao serviço da comunidade.',
  description: 'Uma economia ao serviço da comunidade.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'eCo.op',
  },
}

export const viewport: Viewport = {
  themeColor: '#4d5f4f',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html data-scroll-behavior="smooth" lang="pt" suppressHydrationWarning className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        <LocaleProvider>
          <RegistoServiceWorker />
          <div className="cabecalho-wrapper">
            <header className="site-header">
              <Link href="/" className="logo" style={{ display: 'flex', alignItems: 'center', alignSelf: 'center' }}>
                <Image src="/logo.png" alt="Logo eCo.op" width={521} height={470} style={{ height: '5.6rem', width: 'auto' }} priority />
              </Link>
              <NavMenu />
            </header>
            <BotaoVoltar />
          </div>
          <AvisoAtivarPush />
          <main>
            {children}
          </main>
          <RodapeApp />
          <ChatbotAjuda />
        </LocaleProvider>
      </body>
    </html>
  )
}
