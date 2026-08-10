import type { ProjetoJeira } from '@/lib/supabase'
import { nomeDoRamo } from '@/lib/jeira'

export default function GrelhaProjetosJeira({ projetos }: { projetos: ProjetoJeira[] }) {
  if (projetos.length === 0) {
    return <p className="empty-state">Ainda não há ajudadas para mostrar aqui.</p>
  }

  return (
    <div className="produtos-grid">
      {projetos.map((projeto) => (
        <a key={projeto.id} href={`/ajudadas/${projeto.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            <div className="produto-imagem-placeholder" aria-hidden="true">🤝</div>
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              Ajudadas
            </span>
          </div>
          <div className="produto-info">
            <p className="forum-topico-categoria">{nomeDoRamo(projeto.ramo)}</p>
            <h3>{projeto.titulo}</h3>
            <p className="produto-quantidade">Vagas: {projeto.vagas}</p>
            {projeto.localizacao && <p className="produto-local">📍 {projeto.localizacao}</p>}
          </div>
        </a>
      ))}
    </div>
  )
}
