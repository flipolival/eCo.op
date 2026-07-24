/**
 * Redimensiona e recorta (centro) uma imagem para um quadrado de
 * `tamanho`x`tamanho` píxeis, devolvendo um novo File em JPEG.
 * Usado nas fotos de perfil para garantir um tamanho consistente e
 * não deixar que fotos enormes (câmaras modernas tiram fotos de
 * vários MB) sejam enviadas tal e qual para o servidor.
 */
export async function redimensionarParaQuadrado(ficheiro: File, tamanho = 500): Promise<File> {
  const bitmap = await createImageBitmap(ficheiro)

  const ladoMenor = Math.min(bitmap.width, bitmap.height)
  const origemX = (bitmap.width - ladoMenor) / 2
  const origemY = (bitmap.height - ladoMenor) / 2

  const canvas = document.createElement('canvas')
  canvas.width = tamanho
  canvas.height = tamanho
  const ctx = canvas.getContext('2d')
  if (!ctx) return ficheiro

  ctx.drawImage(bitmap, origemX, origemY, ladoMenor, ladoMenor, 0, 0, tamanho, tamanho)

  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
  if (!blob) return ficheiro

  const nomeBase = ficheiro.name.replace(/\.[^.]+$/, '')
  return new File([blob], `${nomeBase}.jpg`, { type: 'image/jpeg' })
}
