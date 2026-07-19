'use client'

import { useLocale } from '@/lib/i18n'

/**
 * Pequeno componente para usar texto traduzido dentro de páginas que
 * são "server components" (a maioria do Mercado, por exemplo, que vai
 * buscar dados diretamente ao Supabase no servidor). O hook useLocale()
 * só funciona no cliente, por isso isolamos aqui a parte que precisa
 * dele — o resto da página continua a correr no servidor normalmente.
 */
export default function T({ k }: { k: string }) {
  const { t } = useLocale()
  return <>{t(k)}</>
}
