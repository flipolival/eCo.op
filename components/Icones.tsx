type Props = { style?: React.CSSProperties }

const base = {
  width: '1.15em',
  height: '1.15em',
  verticalAlign: '-0.2em',
  display: 'inline-block',
} as const

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function IconeCarrinho({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <circle cx="9" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="17" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <path d="M3 4h2l2.2 11.2a1.6 1.6 0 0 0 1.6 1.3h7.6a1.6 1.6 0 0 0 1.6-1.3L20 8H6" />
    </svg>
  )
}

export function IconeRelogio({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M12 7.5V12l3.2 2" />
    </svg>
  )
}

export function IconeCaixa({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M3.5 8 12 4l8.5 4-8.5 4-8.5-4Z" />
      <path d="M3.5 8v8L12 20l8.5-4V8" />
      <path d="M12 12v8" />
    </svg>
  )
}

export function IconeReciclagem({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M7.5 4.5 5 9h5" />
      <path d="M9.7 4.7A7.8 7.8 0 0 1 19.5 12" />
      <path d="M20 15.3 17.2 19.5l-2.7-4.5" />
      <path d="M17.4 19.7A7.8 7.8 0 0 1 4.5 15.5" />
      <path d="M4.2 19 7 14.5l2.7 4.5" />
      <path d="M6.6 8.6A7.8 7.8 0 0 1 12 4.2" />
    </svg>
  )
}

export function IconeConversa({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M4 5.5h16v10.5H9.5L5 20v-4H4Z" />
    </svg>
  )
}

export function IconeEnvelope({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <rect x="3.2" y="5.5" width="17.6" height="13" rx="1.6" />
      <path d="M4 6.5 12 13l8-6.5" />
    </svg>
  )
}

export function IconeSino({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M6 10.5a6 6 0 0 1 12 0c0 3 1 4.6 1.6 5.5H4.4C5 15.1 6 13.5 6 10.5Z" />
      <path d="M10.2 19a1.9 1.9 0 0 0 3.6 0" />
    </svg>
  )
}

export function IconePessoa({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 19.5c0-3.6 3.1-6 7-6s7 2.4 7 6" />
    </svg>
  )
}

export function IconeFerramentas({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M14.5 6.5 18 3l3 3-3.5 3.5" />
      <path d="M14.5 9.5 20 15a2 2 0 1 1-3 3l-5.5-5.5" />
      <path d="M9 9 4 14a2 2 0 0 0 3 3l5-5" />
    </svg>
  )
}
