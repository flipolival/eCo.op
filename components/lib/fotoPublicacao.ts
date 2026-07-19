import { createClient } from '@/lib/supabase'

/**
 * Envia uma foto para o bucket partilhado "publicacoes-fotos" (usado ao
 * publicar um serviço, um item da Biblioteca de Coisas, ou um material do
 * Roteiro de Materiais) e devolve o URL público.
 */
export async function enviarFotoPublicacao(
  ficheiro: File,
  autorId: string
): Promise<{ url: string } | { erro: string }> {
  const supabase = createClient()
  const extensao = ficheiro.name.split('.').pop()
  const caminho = `${autorId}/${Date.now()}.${extensao}`

  const { error } = await supabase.storage.from('publicacoes-fotos').upload(caminho, ficheiro)

  if (error) {
    return { erro: 'Não foi possível enviar a foto: ' + error.message }
  }

  const { data: urlPublica } = supabase.storage.from('publicacoes-fotos').getPublicUrl(caminho)

  return { url: urlPublica.publicUrl }
}
