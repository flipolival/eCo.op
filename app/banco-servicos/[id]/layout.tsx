import type { Metadata } from 'next'
import { metadadosDePublicacao } from '@/lib/metadados'

// A página é um Client Component, por isso os metadados (título e foto de partilha)
// vêm deste layout do servidor.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  return metadadosDePublicacao({ tabela: 'boletos_servicos', id, caminho: `/banco-servicos/${id}`, tituloEmFalta: 'Serviço não encontrado' })
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
