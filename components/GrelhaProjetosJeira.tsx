'use client'

import type { ProjetoJeira } from '@/lib/supabase'
import { nomeDoRamo } from '@/lib/jeira'
import { useLocale } from '@/lib/i18n'

export default function GrelhaProjetosJeira({ projetos }: { projetos: ProjetoJeira[] }) {
  const { t } = useLocale()

  if (projetos.length === 0) {
    return <p className="empty-state">{t('jeira.semProjetosGrelha')}</p>
  }

  return (
    <div className="produtos-grid">
      {projetos.map((projeto) => (
        <a key={projeto.id} href={`/ajudadas/${projeto.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            <div className="produto-imagem-placeholder" aria-hidden="true">🤝</div>
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              {t('jeira.titulo')}
            </span>
          </div>
          <div className="produto-info">
            <p className="forum-topico-categoria">{nomeDoRamo(projeto.ramo, t)}</p>
            <h3>{projeto.titulo}</h3>
            <p className="produto-quantidade">{t('jeira.vagas')}: {projeto.vagas}</p>
            {projeto.localizacao && <p className="produto-local">📍 {projeto.localizacao}</p>}
          </div>
        </a>
      ))}
    </div>
  )
}
