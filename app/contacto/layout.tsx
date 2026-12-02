import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contacto',
  description: 'Fala com a equipa da eCo.op.',
  alternates: { canonical: '/contacto' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
