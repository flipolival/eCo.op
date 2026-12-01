import { createHash, timingSafeEqual } from 'crypto'

/**
 * Compara dois segredos em tempo constante. Faz o hash de ambos primeiro, para
 * terem sempre o mesmo comprimento (timingSafeEqual exige-o) e para o tempo
 * não revelar o tamanho do segredo.
 */
export function compararSegredo(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}
