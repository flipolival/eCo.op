'use client'

import type { MaterialCircular } from '@/lib/supabase'
import { useLocale } from '@/lib/i18n'
import T from '@/components/T'

const ETAPA_NOME: Record<string, string> = {
  materia_prima: 'Matéria-prima',
  transformacao: 'Transformação',
  reutilizacao: 'Resíduos',
}

function precoDoMaterial(material: MaterialCircular): string {
  if (material.eh_doacao) return 'Doação'
  if (material.preco == null) return 'A combinar'
  if (material.aceita_dinheiro && material.aceita_boletos) return `${material.preco.toFixed(2)}€ ou ${material.preco.toFixed(2)}β`
  if (material.aceita_boletos) return `${material.preco.toFixed(2)}β`
  return `${material.preco.toFixed(2)}€`
}

export default function GrelhaMateriaisRoteiro({ materiais }: { materiais: MaterialCircular[] }) {
  const { t, tt } = useLocale()
  if (materiais.length === 0) {
    return <p className="empty-state">{t('grelha.materiaisVazio')}</p>
  }

  return (
    <div className="produtos-grid">
      {materiais.map((material) => (
        <a key={material.id} href={`/cadeia-circular/${material.id}`} className="produto-card" style={{ display: 'block', position: 'relative' }}>
          <div className="produto-imagem">
            {material.foto_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image
              <img src={material.foto_url} alt={material.titulo} />
            ) : (
              <div className="produto-imagem-placeholder" aria-hidden="true">♻️</div>
            )}
            <span className="produto-badge" style={{ background: 'var(--verde-oliva)', color: 'white' }}>
              <T k="nav.roteiro" />
            </span>
          </div>
          <div className="produto-info">
            <p className="forum-topico-categoria">{tt(ETAPA_NOME[material.etapa] || material.etapa)} · {tt(material.categoria)}</p>
            <h3>{material.titulo}</h3>
            <p className="produto-preco">{tt(precoDoMaterial(material))}</p>
            {material.quantidade != null && (
              <p className="produto-quantidade">{t('grelha.quantidade')} {material.quantidade} {material.unidade}</p>
            )}
            {material.localidade && <p className="produto-local">{material.localidade}</p>}
          </div>
        </a>
      ))}
    </div>
  )
}
