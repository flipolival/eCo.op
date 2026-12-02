import type { Metadata } from 'next'
import { cache } from 'react'
import { createClient } from '@/lib/supabase-server'

/** Endereço público do site (o mesmo que os emails e callbacks usam). */
export const URL_SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ecoop-app.com').replace(/\/+$/, '')

/** Imagem de reserva para cartões de partilha quando a página não tem foto. */
const IMAGEM_PADRAO = '/icons/icon-512.png'

/** Texto numa só linha, cortado em `max` caracteres (para descrições de partilha). */
export function resumir(texto: string | null | undefined, max = 200): string | undefined {
  const limpo = (texto ?? '').replace(/\s+/g, ' ').trim()
  if (!limpo) return undefined
  return limpo.length <= max ? limpo : limpo.slice(0, max - 1).trimEnd() + '…'
}

/**
 * Metadados de uma página pública: título, descrição, endereço canónico e cartões
 * de partilha (Open Graph / Twitter), para que um link colado no WhatsApp, Telegram,
 * etc. mostre o título e a foto certos em vez dos genéricos do site.
 * `caminho` é relativo ao site (ex.: /produtos/123).
 */
export function metadadosDePartilha(opcoes: {
  titulo: string
  descricao?: string
  imagem?: string | null
  caminho: string
}): Metadata {
  const { titulo, descricao, imagem, caminho } = opcoes
  const imagemFinal = imagem || IMAGEM_PADRAO
  // O Open Graph não passa pelo "title.template" do layout, por isso o sufixo vai aqui.
  const tituloPartilha = `${titulo} · eCo.op`
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: caminho },
    openGraph: {
      title: tituloPartilha,
      description: descricao,
      url: caminho,
      siteName: 'eCo.op',
      locale: 'pt_PT',
      type: 'website',
      images: [{ url: imagemFinal }],
    },
    twitter: {
      card: imagem ? 'summary_large_image' : 'summary',
      title: tituloPartilha,
      description: descricao,
      images: [imagemFinal],
    },
  }
}

type RegistoGenerico = Record<string, unknown>

const lerRegistoPublico = cache(async (tabela: string, id: string, colunas: string): Promise<RegistoGenerico | null> => {
  try {
    const supabase = await createClient()
    // Com a sessão de quem pede (ou nenhuma, num robô de partilha): a política de
    // RLS decide o que se vê, exatamente como na própria página.
    const { data } = await supabase.from(tabela).select(colunas).eq('id', id).maybeSingle()
    return (data as unknown as RegistoGenerico) ?? null
  } catch {
    return null
  }
})

/** Primeira foto de um registo que guarda `fotos_urls` (lista) e/ou `foto_url`. */
function primeiraFoto(registo: RegistoGenerico): string | null {
  const lista = registo.fotos_urls
  if (Array.isArray(lista) && typeof lista[0] === 'string') return lista[0]
  return typeof registo.foto_url === 'string' ? registo.foto_url : null
}

/**
 * generateMetadata para páginas de detalhe cuja página em si é um Client Component
 * (por isso não pode exportar generateMetadata): usa-se num layout.tsx da rota [id].
 * Serviços, itens da Biblioteca e materiais do Roteiro têm as mesmas colunas.
 */
export async function metadadosDePublicacao(opcoes: {
  tabela: 'boletos_servicos' | 'biblioteca_itens' | 'materiais_circulares'
  id: string
  caminho: string
  tituloEmFalta: string
}): Promise<Metadata> {
  const { tabela, id, caminho, tituloEmFalta } = opcoes
  const registo = await lerRegistoPublico(tabela, id, 'titulo, descricao, foto_url, fotos_urls')
  if (!registo || typeof registo.titulo !== 'string') {
    return { title: tituloEmFalta, robots: { index: false } }
  }
  return metadadosDePartilha({
    titulo: registo.titulo,
    descricao: resumir(typeof registo.descricao === 'string' ? registo.descricao : null),
    imagem: primeiraFoto(registo),
    caminho,
  })
}
