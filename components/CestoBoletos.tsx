'use client'

import { useLocale } from '@/lib/i18n'
type Props = {
  diasSemUso: number | null
  compacto?: boolean
  mostrarLegenda?: boolean
}

// Limiares de tempo sem uso que definem a "oxidação" (desvalorização
// visual) do cesto de boletos. Abaixo de 7 dias mostra-se o cesto fresco;
// a partir daí, quanto mais tempo parado, mais azulado/oxidado aparece.
const NIVEIS = [
  {
    limiteDias: 7,
    src: '/boletos/cesto-1-fresco.png',
    alt: 'cesto.alt1',
    legenda: 'cesto.leg1',
  },
  {
    limiteDias: 30,
    src: '/boletos/cesto-2-1semana.png',
    alt: 'cesto.alt2',
    legenda: 'cesto.leg2',
  },
  {
    limiteDias: 90,
    src: '/boletos/cesto-3-1mes.png',
    alt: 'cesto.alt3',
    legenda: 'cesto.leg3',
  },
  {
    limiteDias: Infinity,
    src: '/boletos/cesto-4-3meses.png',
    alt: 'cesto.alt4',
    legenda: 'cesto.leg4',
  },
]

function escolherNivel(diasSemUso: number | null) {
  if (diasSemUso === null) return NIVEIS[0]
  return NIVEIS.find((nivel) => diasSemUso <= nivel.limiteDias) || NIVEIS[NIVEIS.length - 1]
}

export default function CestoBoletos({ diasSemUso, compacto = false, mostrarLegenda = true }: Props) {
  const { t } = useLocale()
  const nivel = escolherNivel(diasSemUso)
  const tamanho = compacto ? 88 : 220

  return (
    <div style={{ textAlign: 'center', margin: compacto ? 0 : '1rem 0' }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote user-uploaded photo, host not configured for next/image */}
      <img
        src={nivel.src}
        alt={t(nivel.alt)}
        width={tamanho}
        height={tamanho}
        style={{ objectFit: 'contain', margin: '0 auto', display: 'block' }}
      />
      {mostrarLegenda && (
        <p style={{ fontSize: compacto ? '0.7rem' : '0.85rem', color: 'var(--texto-suave)', marginTop: '0.4rem', maxWidth: compacto ? '110px' : undefined }}>{t(nivel.legenda)}</p>
      )}
    </div>
  )
}
