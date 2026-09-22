import type { ServicoBoleto } from '@/lib/supabase'

export default function GrelhaServicosBanco({ servicos }: { servicos: ServicoBoleto[] }) {
  if (servicos.length === 0) {
    return <p className="empty-state">Ainda não há serviços no Banco de Serviços para mostrar aqui.</p>
  }

  return (
    <div className="produtos-grid">
      {servicos.map((servico) => (
        <a key={servico.id} href={`/banco-servicos/${servico.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            {servico.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={servico.foto_url} alt={servico.titulo} />
            ) : (
              <div className="produto-imagem-placeholder" aria-hidden="true">
                {servico.categoria === 'boleias' ? '🚗' : '🕒'}
              </div>
            )}
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              Banco de Serviços
            </span>
          </div>
          <div className="produto-info">
            <h3>{servico.titulo}</h3>
            {servico.categoria === 'boleias' ? (
              servico.custo_a_dividir != null && (
                <p className="produto-preco">{servico.custo_a_dividir.toFixed(2)}€</p>
              )
            ) : (
              <p className="produto-preco">{servico.boletos_por_hora}β / hora</p>
            )}
          </div>
        </a>
      ))}
    </div>
  )
}
