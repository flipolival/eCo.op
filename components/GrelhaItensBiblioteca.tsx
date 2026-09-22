import type { ItemBiblioteca } from '@/lib/supabase'

export default function GrelhaItensBiblioteca({ itens }: { itens: ItemBiblioteca[] }) {
  if (itens.length === 0) {
    return <p className="empty-state">Ainda não há itens na Biblioteca de Coisas para mostrar aqui.</p>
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
              Biblioteca de Coisas
            </span>
          </div>
          <div className="produto-info">
            <h3>{item.titulo}</h3>
            <p className="produto-preco">
              {item.taxa_desgaste > 0
                ? `${item.taxa_desgaste}β${item.tipo_taxa === 'total' ? ' / empréstimo' : item.tipo_taxa === 'dia' ? ' / dia' : item.tipo_taxa === 'semana' ? ' / semana' : ' / mês'}`
                : 'Grátis'}
            </p>
          </div>
        </a>
      ))}
    </div>
  )
}
