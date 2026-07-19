// Funções auxiliares de geografia, partilhadas entre a página do mapa de
// produtores, o componente de desenho de região e o aviso de novos produtos.
import type { PontoMapa } from './supabase'

// Procura as coordenadas de uma localidade/concelho através do serviço
// gratuito de geocodificação do OpenStreetMap (Nominatim).
export async function geocodificarLocalidade(
  termo: string
): Promise<{ lat: number; lon: number } | null> {
  if (!termo.trim()) return null
  try {
    const resposta = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pt&q=${encodeURIComponent(termo)}`
    )
    const dados = await resposta.json()
    if (dados && dados[0]) {
      return { lat: parseFloat(dados[0].lat), lon: parseFloat(dados[0].lon) }
    }
    return null
  } catch {
    return null
  }
}

// Testa se um ponto está dentro de um polígono, usando o algoritmo do
// "ray casting" (contagem de cruzamentos). O polígono é uma lista ordenada
// de vértices {lat, lng}; não é preciso repetir o primeiro ponto no fim.
export function pontoDentroDoPoligono(ponto: PontoMapa, poligono: PontoMapa[]): boolean {
  if (!poligono || poligono.length < 3) return false

  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const vi = poligono[i]
    const vj = poligono[j]

    const intersecta =
      vi.lat > ponto.lat !== vj.lat > ponto.lat &&
      ponto.lng < ((vj.lng - vi.lng) * (ponto.lat - vi.lat)) / (vj.lat - vi.lat) + vi.lng

    if (intersecta) dentro = !dentro
  }
  return dentro
}
