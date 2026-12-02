import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Sobre a eCo.op',
  description: 'O que é a eCo.op e a quem se destina: uma economia ao serviço da comunidade.',
  alternates: { canonical: '/sobre' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
