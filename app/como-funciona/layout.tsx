import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Como funciona',
  description: 'Como funcionam o mercado, o banco de serviços, a biblioteca de coisas e o roteiro de materiais da eCo.op.',
  alternates: { canonical: '/como-funciona' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
