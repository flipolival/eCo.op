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
      <path d="M 6.28 8.70 A 6.6 6.6 0 0 1 16.24 6.94" />
      <path d="M 15.21 8.17 L 18.23 8.62 L 17.27 5.72" />
      <path d="M 17.72 8.70 A 6.6 6.6 0 0 1 14.26 18.20" />
      <path d="M 13.71 16.70 L 11.81 19.09 L 14.80 19.71" />
      <path d="M 12.00 18.60 A 6.6 6.6 0 0 1 5.50 10.85" />
      <path d="M 7.08 11.13 L 5.95 8.29 L 3.92 10.58" />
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

export function IconeInfo({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="8.2" r="0.15" fill="currentColor" stroke="currentColor" strokeWidth="1.8" />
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

export function IconeJeira({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M12 20V11" />
      <path d="M12 11C12 7.5 9.5 5.5 6 5.5c0 3.5 2.5 5.5 6 5.5Z" />
      <path d="M12 11c0-3.5 2.5-5.5 6-5.5 0 3.5-2.5 5.5-6 5.5Z" />
      <path d="M5 20h14" />
    </svg>
  )
}

export function IconeComunidade({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3 19c0-3.2 2.7-5.2 6-5.2s6 2 6 5.2" />
      <circle cx="17" cy="9.5" r="2.3" />
      <path d="M17.5 14.2c2.2.3 3.5 1.8 3.5 4.3" />
    </svg>
  )
}

export function IconeCooperativa({ style }: Props) {
  return (
    <svg {...svgProps} style={{ ...base, ...style }}>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M5.5 10v9.5h13V10" />
      <circle cx="12" cy="13" r="1.8" />
      <path d="M9 18c0-1.7 1.3-2.8 3-2.8s3 1.1 3 2.8" />
    </svg>
  )
}
