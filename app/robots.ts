import type { MetadataRoute } from 'next'
import { URL_SITE } from '@/lib/metadados'

// Os motores de busca não têm nada a fazer com áreas pessoais, de administração,
// de autenticação ou formulários. As páginas públicas (produtos, produtores,
// cooperativas, serviços...) ficam abertas e listadas no sitemap.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/auth/',
          '/admin',
          '/perfil',
          '/mensagens',
          '/minhas-encomendas',
          '/notificacoes',
          '/produtor/',
          '/negocio/',
          '/utilizadores/',
          '/login',
          '/registo',
          '/recuperar-password',
          '/redefinir-password',
          '/*/novo',
          '/*/editar',
          '/*/painel',
          '/*/pedidos',
          '/*/carteira',
        ],
      },
    ],
    sitemap: `${URL_SITE}/sitemap.xml`,
  }
}
