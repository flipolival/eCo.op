'use client'

import type { ItemBiblioteca } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import T from '@/components/T'

export default function GrelhaItensBiblioteca({ itens }: { itens: ItemBiblioteca[] }) {
  const { t } = useLocale()
  if (itens.length === 0) {
    return <p className="empty-state">{t('grelha.itensVazio')}</p>
  }

  return (
    <div className="produtos-grid">
      {itens.map((item) => (
        <a key={item.id} href={`/biblioteca/${item.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            {item.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={item.foto_url} alt={item.titulo} />
            ) : (
              <div className="produto-imagem-placeholder" aria-hidden="true">📦</div>
            )}
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              <T k="nav.biblioteca" />
            </span>
          </div>
          <div className="produto-info">
            <h3>{item.titulo}</h3>
            <p className="produto-preco">
              {item.taxa_desgaste > 0
                ? `${item.taxa_desgaste}β${item.tipo_taxa === 'total' ? ' ' + t('taxa.porEmprestimo') : item.tipo_taxa === 'dia' ? ' ' + t('taxa.porDia') : item.tipo_taxa === 'semana' ? ' ' + t('taxa.porSemana') : ' ' + t('taxa.porMes')}`
                : t('bibd.gratis')}
            </p>
          </div>
        </a>
      ))}
    </div>
  )
}
