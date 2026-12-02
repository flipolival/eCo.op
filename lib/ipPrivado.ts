import net from 'node:net'

/** IPv4 (a.b.c.d) que não é um endereço público normal. */
function ipv4Privado([a, b, c]: number[]): boolean {
  return (
    a === 0 || // "esta rede"
    a === 10 ||
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local (inclui metadados cloud 169.254.169.254)
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && c === 0) || // IETF
    (a === 192 && b === 0 && c === 2) || // documentação
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) || // testes de desempenho
    (a === 198 && b === 51 && c === 100) || // documentação
    (a === 203 && b === 0 && c === 113) || // documentação
    a >= 224 // multicast, reservado e broadcast
  )
}

/** Expande um IPv6 válido para os seus 8 grupos de 16 bits (null se não conseguir). */
function ipv6Grupos(ip: string): number[] | null {
  let texto = ip.toLowerCase().split('%')[0] // sem o identificador de zona (fe80::1%eth0)
  const comIpv4 = texto.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (comIpv4) {
    const prefixo = comIpv4[1]
    const [a, b, c, d] = comIpv4.slice(2).map(Number)
    if ([a, b, c, d].some((n) => n > 255)) return null
    texto = `${prefixo}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const partes = texto.split('::')
  if (partes.length > 2) return null
  const cabeca = partes[0] ? partes[0].split(':') : []
  const cauda = partes.length === 2 && partes[1] ? partes[1].split(':') : []
  const faltam = 8 - cabeca.length - cauda.length
  if (faltam < 0 || (partes.length === 1 && faltam !== 0)) return null
  const grupos = [...cabeca, ...Array<string>(faltam).fill('0'), ...cauda].map((g) => parseInt(g, 16))
  return grupos.length === 8 && grupos.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? grupos : null
}

/**
 * true se o endereço não for um endereço público normal. Recusa o que não
 * conseguir interpretar. Para IPv6 compara os 8 grupos numéricos, e não o
 * texto: assim apanha todas as grafias (::ffff:7f00:1, ::ffff:127.0.0.1,
 * 0:0:0:0:0:ffff:7f00:1, ...) e os IPv4 embutidos (mapeado, compatível,
 * NAT64 e 6to4).
 */
export function ipPrivado(ip: string): boolean {
  if (net.isIPv4(ip)) return ipv4Privado(ip.split('.').map(Number))
  if (!net.isIPv6(ip)) return true
  const g = ipv6Grupos(ip)
  if (!g) return true
  const v4 = (alto: number, baixo: number) => [alto >> 8, alto & 255, baixo >> 8, baixo & 255]

  if (g.slice(0, 7).every((x) => x === 0) && g[7] <= 1) return true // :: e ::1
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) return ipv4Privado(v4(g[6], g[7])) // ::ffff:a.b.c.d e ::a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return ipv4Privado(v4(g[6], g[7])) // NAT64
  if (g[0] === 0x2002) return ipv4Privado(v4(g[1], g[2])) // 6to4
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8)) return true // Teredo e documentação
  if ((g[0] & 0xfe00) === 0xfc00) return true // fc00::/7 (endereços locais únicos)
  if ((g[0] & 0xffc0) === 0xfe80) return true // fe80::/10 (link-local)
  if ((g[0] & 0xffc0) === 0xfec0) return true // fec0::/10 (site-local, obsoleto)
  if ((g[0] & 0xff00) === 0xff00) return true // multicast
  return false
}
